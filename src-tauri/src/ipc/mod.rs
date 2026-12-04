//! IPC: single instance via tauri-plugin-single-instance, Unix domain
//! socket (named pipe on Windows). CLI: --toggle, --mode, --status,
//! --diagnose, --version.

/// Commands accepted over the IPC socket.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum IpcCommand {
    Toggle,
    SetMode(String),
    Status,
    Diagnose,
}

/// Parse a CLI flag pair into an IPC command.
pub fn parse_cli(args: &[String]) -> Option<IpcCommand> {
    match args.first().map(String::as_str) {
        Some("--toggle") => Some(IpcCommand::Toggle),
        Some("--mode") => args.get(1).map(|m| IpcCommand::SetMode(m.clone())),
        Some("--status") => Some(IpcCommand::Status),
        Some("--diagnose") => Some(IpcCommand::Diagnose),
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
    fn ignores_unknown_flags() {
        assert_eq!(parse_cli(&["--bogus".into()]), None);
    }
}
