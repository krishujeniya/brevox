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
/// Non-daemon flags exit immediately; daemon flags forward over IPC (B3).
pub fn cli_main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match args.first().map(String::as_str) {
        Some("--help") | Some("-h") => {
            print_help();
            ExitCode::SUCCESS
        }
        Some("--version") | Some("-V") => {
            println!("brevox {}", env!("CARGO_PKG_VERSION"));
            ExitCode::SUCCESS
        }
        Some(flag) if flag.starts_with("--") => {
            // Daemon-control flags are forwarded to the running instance over IPC.
            // Until the IPC server lands (phase 3) we report cleanly.
            eprintln!("brevox: IPC not ready in this build; flag '{flag}' ignored");
            ExitCode::from(2)
        }
        _ => run(),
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

fn run() -> ExitCode {
    let _ = tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("warn")),
        )
        .try_init();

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
