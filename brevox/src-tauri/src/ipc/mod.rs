//! IPC: single instance via tauri-plugin-single-instance, Unix domain
//! socket (named pipe on Windows). CLI: --toggle, --mode, --status,
//! --diagnose, --version.
//!
//! The daemon binds `$XDG_RUNTIME_DIR/brevox.sock` (Linux/BSD) or a
//! namespaced path under the data dir. Second-instance CLI invocations
//! connect to the socket and send one JSON line; the daemon replies with
//! a JSON response and closes.

#[cfg(unix)]
use std::io::{BufRead, BufReader, Write};
use std::path::PathBuf;

/// Commands accepted over the IPC socket / CLI.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum IpcCommand {
    Toggle,
    SetMode(String),
    Status,
    Diagnose,
    Quit,
    Help,
    Version,
}

/// Parse a CLI flag pair into an IPC command.
pub fn parse_cli(args: &[String]) -> Option<IpcCommand> {
    match args.first().map(String::as_str) {
        Some("--toggle") => Some(IpcCommand::Toggle),
        Some("--mode") => args.get(1).map(|m| IpcCommand::SetMode(m.clone())),
        Some("--status") => Some(IpcCommand::Status),
        Some("--diagnose") => Some(IpcCommand::Diagnose),
        Some("--quit") | Some("--stop") => Some(IpcCommand::Quit),
        Some("--help") | Some("-h") => Some(IpcCommand::Help),
        Some("--version") | Some("-V") => Some(IpcCommand::Version),
        _ => None,
    }
}

/// Daemon runtime state reported by --status.
#[derive(Debug, Clone, serde::Serialize)]
pub struct Status {
    pub recording: bool,
    pub mode: String,
    pub state: String,
}

/// Wire protocol: one JSON object per line, both directions.
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct IpcRequest {
    pub cmd: String,
    #[serde(default)]
    pub arg: Option<String>,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct IpcResponse {
    pub ok: bool,
    #[serde(default)]
    pub result: Option<serde_json::Value>,
    #[serde(default)]
    pub error: Option<String>,
}

impl IpcRequest {
    pub fn from_command(cmd: &IpcCommand) -> Self {
        match cmd {
            IpcCommand::Toggle => Self {
                cmd: "toggle".into(),
                arg: None,
            },
            IpcCommand::SetMode(m) => Self {
                cmd: "set_mode".into(),
                arg: Some(m.clone()),
            },
            IpcCommand::Status => Self {
                cmd: "status".into(),
                arg: None,
            },
            IpcCommand::Diagnose => Self {
                cmd: "diagnose".into(),
                arg: None,
            },
            IpcCommand::Quit => Self {
                cmd: "quit".into(),
                arg: None,
            },
            IpcCommand::Help => Self {
                cmd: "help".into(),
                arg: None,
            },
            IpcCommand::Version => Self {
                cmd: "version".into(),
                arg: None,
            },
        }
    }
}

/// Remove the daemon's Unix socket if it exists (safe on clean shutdown).
pub fn cleanup_socket() {
    #[cfg(unix)]
    {
        let path = socket_path();
        if let Err(e) = std::fs::remove_file(&path) {
            if e.kind() != std::io::ErrorKind::NotFound {
                tracing::warn!("failed to remove ipc socket {}: {e}", path.display());
            }
        }
    }
}

/// Path of the daemon's Unix socket.
pub fn socket_path() -> PathBuf {
    if let Ok(rt) = std::env::var("XDG_RUNTIME_DIR") {
        if !rt.is_empty() {
            return PathBuf::from(rt).join("brevox.sock");
        }
    }
    let data = dirs_fallback();
    data.join("brevox").join("brevox.sock")
}

#[cfg(target_os = "linux")]
fn dirs_fallback() -> PathBuf {
    std::env::var("HOME")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("/tmp"))
}

#[cfg(not(target_os = "linux"))]
fn dirs_fallback() -> PathBuf {
    std::env::temp_dir()
}

/// Client side: send a command to a running daemon, return its response.
/// Errors if the socket is absent (daemon not running).
pub fn send_command(cmd: &IpcCommand) -> Result<IpcResponse, String> {
    #[cfg(unix)]
    {
        use std::os::unix::net::UnixStream;
        let path = socket_path();
        let mut stream = UnixStream::connect(&path)
            .map_err(|e| format!("cannot reach Brevox daemon at {}: {e}", path.display()))?;
        let _ = stream.set_read_timeout(Some(IPC_IO_TIMEOUT));
        let _ = stream.set_write_timeout(Some(IPC_IO_TIMEOUT));
        let req = IpcRequest::from_command(cmd);
        let line = serde_json::to_string(&req).map_err(|e| e.to_string())? + "\n";
        stream
            .write_all(line.as_bytes())
            .map_err(|e| format!("ipc write failed: {e}"))?;
        stream
            .shutdown(std::net::Shutdown::Write)
            .map_err(|e| e.to_string())?;
        let mut reader = BufReader::new(stream);
        let buf = read_bounded_line(&mut reader, MAX_IPC_RESPONSE_BYTES)?;
        serde_json::from_str::<IpcResponse>(buf.trim())
            .map_err(|e| format!("ipc decode failed: {e}"))
    }
    #[cfg(windows)]
    {
        // Named-pipe client lands with the Windows release; until then the
        // single-instance plugin still prevents duplicates.
        let _ = cmd;
        Err("ipc client not yet implemented on Windows".into())
    }
    #[cfg(not(any(unix, windows)))]
    {
        Err("ipc unsupported on this platform".into())
    }
}

/// Maximum accepted IPC request line length (prevents unbounded reads).
pub const MAX_IPC_LINE_BYTES: usize = 4096;

/// Maximum accepted IPC response line length (status/diagnose JSON).
pub const MAX_IPC_RESPONSE_BYTES: usize = 64 * 1024;

/// Read/write timeout applied to IPC Unix sockets so stalled peers cannot hang CLI or workers.
pub const IPC_IO_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(5);

/// Read a single newline-terminated IPC line up to `max_bytes`.
/// Returns `Err` if the line exceeds `max_bytes` without terminating.
#[cfg(unix)]
pub fn read_bounded_line<R: std::io::BufRead>(
    reader: &mut R,
    max_bytes: usize,
) -> Result<String, String> {
    use std::io::Read;
    let mut buf = Vec::new();
    let limit = (max_bytes + 1) as u64;
    reader
        .take(limit)
        .read_until(b'\n', &mut buf)
        .map_err(|e| format!("ipc read failed: {e}"))?;
    if buf.len() > max_bytes {
        return Err("ipc request too large".into());
    }
    String::from_utf8(buf).map_err(|e| format!("ipc invalid utf-8: {e}"))
}

/// Server side: bind the socket (removing stale file first), restrict to
/// owner-only (0600), and return the listener.
#[cfg(unix)]
pub fn bind_server() -> Result<std::os::unix::net::UnixListener, String> {
    use std::os::unix::fs::PermissionsExt;
    use std::os::unix::net::UnixListener;
    let path = socket_path();
    if path.exists() {
        let _ = std::fs::remove_file(&path); // stale socket from a crashed daemon
    }
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let listener = UnixListener::bind(&path)
        .map_err(|e| format!("ipc bind failed at {}: {e}", path.display()))?;
    std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o600))
        .map_err(|e| format!("ipc chmod failed at {}: {e}", path.display()))?;
    Ok(listener)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_toggle() {
        assert_eq!(parse_cli(&["--toggle".into()]), Some(IpcCommand::Toggle));
    }

    #[test]
    fn parses_mode_with_slug() {
        assert_eq!(
            parse_cli(&["--mode".into(), "cli-agent".into()]),
            Some(IpcCommand::SetMode("cli-agent".into()))
        );
    }

    #[test]
    fn parses_diagnose_status_version_quit() {
        assert_eq!(
            parse_cli(&["--diagnose".into()]),
            Some(IpcCommand::Diagnose)
        );
        assert_eq!(parse_cli(&["--status".into()]), Some(IpcCommand::Status));
        assert_eq!(parse_cli(&["--version".into()]), Some(IpcCommand::Version));
        assert_eq!(parse_cli(&["--quit".into()]), Some(IpcCommand::Quit));
        assert_eq!(parse_cli(&["--stop".into()]), Some(IpcCommand::Quit));
    }

    #[test]
    fn quit_request_round_trips_json() {
        let req = IpcRequest::from_command(&IpcCommand::Quit);
        let json = serde_json::to_string(&req).unwrap();
        let back: IpcRequest = serde_json::from_str(&json).unwrap();
        assert_eq!(back.cmd, "quit");
        assert!(back.arg.is_none());
    }

    #[test]
    fn ignores_unknown_flags() {
        assert_eq!(parse_cli(&["--bogus".into()]), None);
    }

    #[test]
    fn request_round_trips_json() {
        let req = IpcRequest::from_command(&IpcCommand::SetMode("prompt".into()));
        let json = serde_json::to_string(&req).unwrap();
        let back: IpcRequest = serde_json::from_str(&json).unwrap();
        assert_eq!(back.cmd, "set_mode");
        assert_eq!(back.arg.as_deref(), Some("prompt"));
    }

    #[cfg(unix)]
    #[test]
    fn socket_round_trip() {
        // Bind on an ephemeral path to avoid clashing with a live daemon.
        let dir = std::env::temp_dir().join(format!("brevox-ipc-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let sock = dir.join("t.sock");
        let listener = std::os::unix::net::UnixListener::bind(&sock).unwrap();
        let handle = std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut reader = BufReader::new(stream.try_clone().unwrap());
            let mut line = String::new();
            reader.read_line(&mut line).unwrap();
            let req: IpcRequest = serde_json::from_str(line.trim()).unwrap();
            assert_eq!(req.cmd, "status");
            let resp = IpcResponse {
                ok: true,
                result: Some(serde_json::json!({"state":"idle"})),
                error: None,
            };
            writeln!(stream, "{}", serde_json::to_string(&resp).unwrap()).unwrap();
        });
        // Exercise the same framing the client uses, against this socket.
        use std::io::Write as _;
        let mut stream = std::os::unix::net::UnixStream::connect(&sock).unwrap();
        let line =
            serde_json::to_string(&IpcRequest::from_command(&IpcCommand::Status)).unwrap() + "\n";
        stream.write_all(line.as_bytes()).unwrap();
        stream.shutdown(std::net::Shutdown::Write).unwrap();
        let mut reader = BufReader::new(stream);
        let mut buf = String::new();
        reader.read_line(&mut buf).unwrap();
        let resp: IpcResponse = serde_json::from_str(buf.trim()).unwrap();
        assert!(resp.ok);
        handle.join().unwrap();
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[cfg(unix)]
    #[test]
    fn bounded_line_rejects_oversized_payload() {
        let mut ok_reader = BufReader::new(std::io::Cursor::new(b"{\"cmd\":\"status\"}\n"));
        assert_eq!(
            read_bounded_line(&mut ok_reader, MAX_IPC_LINE_BYTES)
                .unwrap()
                .trim(),
            r#"{"cmd":"status"}"#
        );
        let big = vec![b'a'; MAX_IPC_LINE_BYTES + 16];
        let mut big_reader = BufReader::new(std::io::Cursor::new(big));
        assert!(read_bounded_line(&mut big_reader, MAX_IPC_LINE_BYTES)
            .unwrap_err()
            .contains("too large"));
    }

    #[cfg(unix)]
    #[test]
    fn socket_permissions_can_be_restricted_to_0600() {
        use std::os::unix::fs::PermissionsExt;
        let dir = std::env::temp_dir().join(format!("brevox-ipc-perm-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let sock = dir.join("p.sock");
        let _listener = std::os::unix::net::UnixListener::bind(&sock).unwrap();
        std::fs::set_permissions(&sock, std::fs::Permissions::from_mode(0o600)).unwrap();
        let mode = std::fs::metadata(&sock).unwrap().permissions().mode() & 0o777;
        assert_eq!(mode, 0o600);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
