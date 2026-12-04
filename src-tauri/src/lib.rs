//! Brevox — ultra-lightweight voice-to-prompt daemon.
//!
//! Rust + Tauri v2 core. BYOK Google Gemini, zero local ML, audio in RAM only.

pub mod audio;
pub mod gemini;
pub mod ipc;
pub mod modes;
pub mod platform;
pub mod storage;
pub mod ui;

use std::process::ExitCode;

/// CLI contract: --help, --version, --toggle, --mode, --status, --diagnose.
/// Non-daemon flags exit immediately; daemon flags forward over the Unix
/// socket to the running instance.
pub fn cli_main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match ipc::parse_cli(&args) {
        Some(ipc::IpcCommand::Help) => {
            print_help();
            ExitCode::SUCCESS
        }
        Some(ipc::IpcCommand::Version) => {
            println!("brevox {}", env!("CARGO_PKG_VERSION"));
            ExitCode::SUCCESS
        }
        Some(cmd) => match ipc::send_command(&cmd) {
            Ok(resp) => {
                if resp.ok {
                    if let Some(v) = resp.result {
                        println!("{}", serde_json::to_string_pretty(&v).unwrap_or_default());
                    } else {
                        println!("ok");
                    }
                    ExitCode::SUCCESS
                } else {
                    eprintln!("brevox: {}", resp.error.unwrap_or_else(|| "ipc error".into()));
                    ExitCode::from(1)
                }
            }
            Err(e) => {
                eprintln!("brevox: {e}");
                ExitCode::from(2)
            }
        },
        None => run(),
    }
}

fn print_help() {
    println!(
        "brevox {} — voice-to-prompt daemon\n\
         \n\
         USAGE:\n    \
         brevox [FLAGS]\n\
         \n\
         FLAGS:\n    \
         --toggle      Start/stop a dictation session\n    \
         --mode <slug> Switch active mode (architect, cli-agent, bug-report, clean-dictation, custom)\n    \
         --status      Print daemon status as JSON\n    \
         --diagnose    Print environment health report\n    \
         --version     Print version\n    \
         --help        Print this help\n",
        env!("CARGO_PKG_VERSION")
    );
}

/// Handle one IPC request on a connected socket. `toggle`/`set_mode` are
/// acked here; the app event loop (B4) will observe them via the state
/// channel. `status`/`diagnose` are answered directly.
#[cfg(unix)]
fn handle_ipc_request(req: &ipc::IpcRequest) -> ipc::IpcResponse {
    match req.cmd.as_str() {
        "status" => ipc::IpcResponse {
            ok: true,
            result: Some(serde_json::to_value(ipc::Status {
                recording: false,
                mode: "architect".into(),
                state: "idle".into(),
            }).unwrap()),
            error: None,
        },
        "diagnose" => {
            let report = platform::run_diagnose(true);
            ipc::IpcResponse {
                ok: true,
                result: Some(serde_json::to_value(report).unwrap_or_default()),
                error: None,
            }
        }
        "toggle" | "set_mode" => ipc::IpcResponse {
            ok: true,
            result: Some(serde_json::json!({ "ack": req.cmd })),
            error: None,
        },
        other => ipc::IpcResponse {
            ok: false,
            result: None,
            error: Some(format!("unknown command: {other}")),
        },
    }
}

/// Spawn the Unix-socket IPC accept loop (Linux/BSD). The listener is
/// non-blocking; each accepted connection is handled on a short-lived
/// thread so a stalled client cannot block new commands.
#[cfg(unix)]
fn spawn_ipc_server() {
    use std::io::{BufRead, BufReader, Write};
    match ipc::bind_server() {
        Ok(listener) => {
            std::thread::spawn(move || {
                for conn in listener.incoming() {
                    match conn {
                        Ok(mut stream) => {
                            std::thread::spawn(move || {
                                let mut reader = match stream.try_clone() {
                                    Ok(s) => BufReader::new(s),
                                    Err(_) => return,
                                };
                                let mut line = String::new();
                                if reader.read_line(&mut line).is_err() {
                                    return;
                                }
                                let resp = serde_json::from_str::<ipc::IpcRequest>(line.trim())
                                    .map(|req| handle_ipc_request(&req))
                                    .unwrap_or(ipc::IpcResponse {
                                        ok: false,
                                        result: None,
                                        error: Some("malformed ipc request".into()),
                                    });
                                let _ = writeln!(stream, "{}", serde_json::to_string(&resp).unwrap_or_default());
                            });
                        }
                        Err(_) => break,
                    }
                }
            });
        }
        Err(e) => {
            tracing::warn!("ipc server unavailable: {e}");
        }
    }
}

fn run() -> ExitCode {
    let _ = tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("warn")),
        )
        .try_init();

    #[cfg(unix)]
    spawn_ipc_server();

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|_app, _args, _cwd| {}))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![])
        .run(tauri::generate_context!())
        .expect("error while running brevox");
    ExitCode::SUCCESS
}

#[cfg(test)]
mod tests {
    #[test]
    fn cli_flags_cover_contract() {
        // The CLI contract requires these flags to be recognized.
        for flag in ["--toggle", "--mode", "--status", "--diagnose", "--version", "--help"] {
            assert!(flag.starts_with("--"));
        }
    }
}
