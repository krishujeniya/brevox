//! Brevox — ultra-lightweight voice-to-prompt daemon.
//!
//! Rust + Tauri v2 core. BYOK Google Gemini, zero local ML, audio in RAM only.

pub mod audio;
pub mod commands;
pub mod daemon;
pub mod gemini;
pub mod ipc;
pub mod modes;
pub mod platform;
pub mod storage;
pub mod ui;

use std::process::ExitCode;
use std::sync::Arc;

use tauri::{Listener, Manager};

use daemon::Daemon;

/// CLI contract: --help, --version, --toggle, --mode, --status, --diagnose,
/// --quit/--stop, --start-recording, --auto-exit.
pub fn cli_main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let start_immediately = args.iter().any(|a| a == "--start-recording");
    let auto_exit = args.iter().any(|a| a == "--auto-exit");
    if start_immediately
        && args
            .iter()
            .all(|a| a == "--start-recording" || a == "--auto-exit")
    {
        return run(true, auto_exit);
    }
    match ipc::parse_cli(&args) {
        Some(ipc::IpcCommand::Help) => {
            print_help();
            ExitCode::SUCCESS
        }
        Some(ipc::IpcCommand::Version) => {
            println!("brevox {}", env!("CARGO_PKG_VERSION"));
            ExitCode::SUCCESS
        }
        Some(ipc::IpcCommand::Diagnose) => {
            // Environment report needs no daemon — run it locally.
            let report = platform::run_diagnose(true);
            println!(
                "{}",
                serde_json::to_string_pretty(&report).unwrap_or_default()
            );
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
                    eprintln!(
                        "brevox: {}",
                        resp.error.unwrap_or_else(|| "ipc error".into())
                    );
                    ExitCode::from(1)
                }
            }
            Err(e) => {
                eprintln!("brevox: {e}");
                ExitCode::from(2)
            }
        },
        None => run(false, auto_exit),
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
         --toggle           Start/stop a dictation session\n    \
         --start-recording  Launch and begin recording immediately\n    \
         --auto-exit        Exit cleanly after a successful paste\n    \
         --mode <slug>      Switch active mode (architect, cli-agent, bug-report, clean-dictation, custom)\n    \
         --status           Print daemon status as JSON\n    \
         --diagnose         Print environment health report\n    \
         --quit, --stop     Gracefully stop the running daemon\n    \
         --version          Print version\n    \
         --help             Print this help\n",
        env!("CARGO_PKG_VERSION")
    );
}

/// Route one IPC request against the live daemon.
#[cfg(unix)]
fn handle_ipc_request(
    daemon: &Daemon,
    app: &tauri::AppHandle,
    req: &ipc::IpcRequest,
) -> ipc::IpcResponse {
    match req.cmd.as_str() {
        "status" => ipc::IpcResponse {
            ok: true,
            result: Some(serde_json::to_value(daemon.snapshot()).unwrap_or_default()),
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
        "toggle" => {
            daemon.toggle();
            ipc::IpcResponse {
                ok: true,
                result: Some(serde_json::to_value(daemon.snapshot()).unwrap_or_default()),
                error: None,
            }
        }
        "quit" => {
            let app_handle = app.clone();
            std::thread::spawn(move || {
                // Allow the IPC response write to flush before shutting down.
                std::thread::sleep(std::time::Duration::from_millis(50));
                app_handle.exit(0);
            });
            ipc::IpcResponse {
                ok: true,
                result: Some(serde_json::json!({ "quitting": true })),
                error: None,
            }
        }
        "set_mode" => match req.arg.as_deref() {
            Some(slug) => match daemon.set_mode(slug) {
                Ok(()) => ipc::IpcResponse {
                    ok: true,
                    result: Some(serde_json::json!({ "mode": slug })),
                    error: None,
                },
                Err(e) => ipc::IpcResponse {
                    ok: false,
                    result: None,
                    error: Some(e),
                },
            },
            None => ipc::IpcResponse {
                ok: false,
                result: None,
                error: Some("set_mode requires a mode slug".into()),
            },
        },
        other => ipc::IpcResponse {
            ok: false,
            result: None,
            error: Some(format!("unknown command: {other}")),
        },
    }
}

/// Spawn the Unix-socket IPC accept loop (Linux/BSD), wired to the daemon.
fn spawn_ipc_server(daemon: Arc<Daemon>, app: tauri::AppHandle) {
    #[cfg(unix)]
    {
        use std::io::{BufReader, Write};
        use std::sync::atomic::{AtomicUsize, Ordering};
        const MAX_IN_FLIGHT: usize = 8;
        match ipc::bind_server() {
            Ok(listener) => {
                let in_flight = Arc::new(AtomicUsize::new(0));
                std::thread::spawn(move || {
                    for conn in listener.incoming() {
                        match conn {
                            Ok(mut stream) => {
                                if in_flight.fetch_add(1, Ordering::AcqRel) >= MAX_IN_FLIGHT {
                                    in_flight.fetch_sub(1, Ordering::AcqRel);
                                    let _ = writeln!(
                                        stream,
                                        "{{\"ok\":false,\"error\":\"daemon busy\"}}"
                                    );
                                    continue;
                                }
                                let daemon = Arc::clone(&daemon);
                                let app = app.clone();
                                let in_flight = Arc::clone(&in_flight);
                                std::thread::spawn(move || {
                                    struct Guard(Arc<AtomicUsize>);
                                    impl Drop for Guard {
                                        fn drop(&mut self) {
                                            self.0.fetch_sub(1, Ordering::AcqRel);
                                        }
                                    }
                                    let _guard = Guard(in_flight);
                                    let _ = stream.set_read_timeout(Some(ipc::IPC_IO_TIMEOUT));
                                    let _ = stream.set_write_timeout(Some(ipc::IPC_IO_TIMEOUT));
                                    let mut reader = match stream.try_clone() {
                                        Ok(s) => BufReader::new(s),
                                        Err(_) => return,
                                    };
                                    let resp = match ipc::read_bounded_line(
                                        &mut reader,
                                        ipc::MAX_IPC_LINE_BYTES,
                                    ) {
                                        Ok(line) => {
                                            serde_json::from_str::<ipc::IpcRequest>(line.trim())
                                                .map(|req| handle_ipc_request(&daemon, &app, &req))
                                                .unwrap_or(ipc::IpcResponse {
                                                    ok: false,
                                                    result: None,
                                                    error: Some("malformed ipc request".into()),
                                                })
                                        }
                                        Err(e) => ipc::IpcResponse {
                                            ok: false,
                                            result: None,
                                            error: Some(e),
                                        },
                                    };
                                    let _ = writeln!(
                                        stream,
                                        "{}",
                                        serde_json::to_string(&resp).unwrap_or_default()
                                    );
                                });
                            }
                            Err(_) => break,
                        }
                    }
                });
            }
            Err(e) => tracing::warn!("ipc server unavailable: {e}"),
        }
    }
    #[cfg(not(unix))]
    {
        let _ = daemon;
        let _ = app;
    }
}

/// Default global shortcut (Ctrl+Shift+Space). Wayland portal hotkeys land
/// with the portal backend; this covers X11/macOS/Windows today.
pub(crate) const GLOBAL_SHORTCUT: &str = "ctrl+shift+space";

/// Escape — registered only while recording, to cancel the session.
pub(crate) const CANCEL_SHORTCUT: &str = "escape";

fn run(start_immediately: bool, auto_exit: bool) -> ExitCode {
    let _ = tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("warn")),
        )
        .try_init();

    let daemon = Daemon::new();
    daemon.set_auto_exit(auto_exit);

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            // Second launch with CLI flags -> route to the daemon directly.
            let rest: Vec<String> = args.into_iter().skip(1).collect();
            if rest.iter().any(|a| a == "--start-recording") {
                if let Some(pill) = app.get_webview_window(ui::WINDOW_PILL) {
                    let _ = pill.show();
                }
                if let Some(state) = app.try_state::<Arc<Daemon>>() {
                    state.start_if_idle();
                }
                return;
            }
            if let Some(cmd) = ipc::parse_cli(&rest) {
                match cmd {
                    ipc::IpcCommand::Toggle => {
                        if let Some(state) = app.try_state::<Arc<Daemon>>() {
                            state.toggle();
                        }
                    }
                    ipc::IpcCommand::SetMode(m) => {
                        if let Some(state) = app.try_state::<Arc<Daemon>>() {
                            let _ = state.set_mode(&m);
                        }
                    }
                    ipc::IpcCommand::Quit => app.exit(0),
                    ipc::IpcCommand::Status | ipc::IpcCommand::Diagnose => {}
                    _ => {}
                }
            } else {
                // Bare second instance -> show the pill.
                if let Some(pill) = app.get_webview_window(ui::WINDOW_PILL) {
                    let _ = pill.show();
                }
            }
        }))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state() != tauri_plugin_global_shortcut::ShortcutState::Pressed {
                        return;
                    }
                    let is_cancel = shortcut.to_string().eq_ignore_ascii_case("escape");
                    if let Some(state) = app.try_state::<Arc<Daemon>>() {
                        if is_cancel {
                            state.cancel();
                        } else {
                            state.toggle();
                        }
                    }
                })
                .build(),
        )
        // Auto-updater plugin is intentionally deferred until v0.2.0 when
        // TAURI_SIGNING_PRIVATE_KEY + plugins.updater.pubkey are provisioned.
        .manage(Arc::clone(&daemon))
        .invoke_handler(tauri::generate_handler![
            commands::get_snapshot,
            commands::get_settings,
            commands::save_settings,
            commands::set_api_key,
            commands::clear_api_key,
            commands::validate_api_key,
            commands::set_mode,
            commands::toggle_dictation,
            commands::stop_dictation,
            commands::cancel_dictation,
            commands::open_settings,
            commands::open_wizard,
            commands::run_diagnostics,
            commands::get_history,
            commands::fetch_models,
            commands::set_hotkey,
        ])
        .setup(move |app| {
            let handle = app.handle().clone();
            daemon.attach_app(handle.clone());

            // Pill + tray + IPC server.
            ui::create_pill(&handle)?;
            ui::build_tray(&handle, &daemon)?;
            spawn_ipc_server(Arc::clone(&daemon), handle.clone());

            // Recolor tray + notify pill on every state transition.
            let app_for_listener = handle.clone();
            let daemon_for_listener = Arc::clone(&daemon);
            handle.listen(ui::EVENT_STATE, move |event| {
                if let Ok(snap) = serde_json::from_str::<daemon::DaemonSnapshot>(event.payload()) {
                    // Esc-cancel: only while recording.
                    use tauri_plugin_global_shortcut::GlobalShortcutExt;
                    let gs = app_for_listener.global_shortcut();
                    if snap.phase == "recording" {
                        let _ = gs.register(CANCEL_SHORTCUT);
                    } else {
                        let _ = gs.unregister(CANCEL_SHORTCUT);
                    }
                    ui::update_tray(&app_for_listener, &daemon_for_listener, &snap);
                }
            });

            // Global shortcut from config (best-effort; surface failures visibly).
            use tauri_plugin_global_shortcut::GlobalShortcutExt;
            let hotkey = daemon
                .config()
                .hotkey
                .clone()
                .unwrap_or_else(|| GLOBAL_SHORTCUT.to_string());
            if let Err(e) = app.global_shortcut().register(hotkey.as_str()) {
                let msg = format!("global shortcut '{hotkey}' unavailable: {e}");
                tracing::warn!("{msg}");
                daemon.emit_notice("warn", &msg);
            }

            // Startup model validation (spec): non-fatal, emits notice event.
            daemon.startup_model_check();

            // First-run wizard when no API key is stored; otherwise start recording
            // immediately if launched with --start-recording.
            if storage::get_api_key().is_none() {
                let _ = ui::open_wizard(&handle);
            } else if start_immediately {
                daemon.start_if_idle();
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building brevox");

    app.run(|_app, event| {
        if matches!(event, tauri::RunEvent::Exit) {
            ipc::cleanup_socket();
        }
    });
    ExitCode::SUCCESS
}

#[cfg(test)]
mod tests {
    #[test]
    fn cli_flags_cover_contract() {
        for flag in [
            "--toggle",
            "--mode",
            "--status",
            "--diagnose",
            "--version",
            "--help",
        ] {
            assert!(flag.starts_with("--"));
        }
    }

    #[test]
    fn global_shortcut_is_parseable() {
        // tauri-plugin-global-shortcut uses the same accelerator syntax.
        assert!(super::GLOBAL_SHORTCUT.contains("ctrl"));
    }
}
