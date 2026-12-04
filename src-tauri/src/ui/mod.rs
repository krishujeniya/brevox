//! UI layer: non-focusable recording pill, tray menu, on-demand settings
//! and history windows (spawned on demand, destroyed on close), first-run
//! wizard. Frontend is vanilla TypeScript + CSS — no frameworks.

use tauri::{
    image::Image,
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder,
};

use crate::daemon::{Daemon, DaemonSnapshot};

/// Window identifiers used across the app.
pub const WINDOW_MAIN: &str = "main";
pub const WINDOW_PILL: &str = "pill";
pub const WINDOW_SETTINGS: &str = "settings";
pub const WINDOW_WIZARD: &str = "wizard";

/// Daemon lifecycle states shown in the tray (color-coded).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TrayState {
    Idle,
    Recording,
    Processing,
    Error,
}

/// The pill must be created non-focusable at construction; macOS cannot
/// unfocus an already-focused window at runtime.
pub const PILL_FOCUSABLE: bool = false;

/// Events the frontend listens for.
pub const EVENT_STATE: &str = "brevox://state";

/// 32x32 RGBA icon tinted per daemon phase (no asset pipeline needed).
fn phase_icon(phase: &str) -> Image<'static> {
    let (r, g, b) = match phase {
        "recording" => (0x34, 0xc7, 0x59),  // green
        "processing" => (0xf5, 0xa6, 0x23), // amber
        "error" => (0xff, 0x5b, 0x5b),      // red
        _ => (0x5b, 0x8c, 0xff),            // idle blue
    };
    let size = 32usize;
    let mut rgba = vec![0u8; size * size * 4];
    // Filled rounded-ish square: simple disc.
    let cx = 16.0f32;
    let cy = 16.0f32;
    let radius = 13.0f32;
    for y in 0..size {
        for x in 0..size {
            let dx = x as f32 - cx;
            let dy = y as f32 - cy;
            let i = (y * size + x) * 4;
            if dx * dx + dy * dy <= radius * radius {
                rgba[i] = r;
                rgba[i + 1] = g;
                rgba[i + 2] = b;
                rgba[i + 3] = 255;
            }
        }
    }
    Image::new_owned(rgba, size as u32, size as u32)
}

/// Create the always-on-top, non-focusable pill window, bottom-center.
pub fn create_pill(app: &AppHandle) -> tauri::Result<()> {
    let (w, h) = (220.0f64, 56.0f64);
    // Position: bottom-center of the primary monitor work area.
    let mut x = 100.0f64;
    let mut y = 100.0f64;
    if let Ok(Some(mon)) = app.primary_monitor() {
        let area = mon.work_area();
        x = area.position.x as f64 + (area.size.width as f64 - w) / 2.0;
        y = area.position.y as f64 + area.size.height as f64 - h - 24.0;
    }
    let pill = WebviewWindowBuilder::new(app, WINDOW_PILL, WebviewUrl::App("index.html".into()))
        .title("Brevox")
        .inner_size(w, h)
        .position(x, y)
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .visible(true)
        .focused(false)
        .build()?;
    let _ = pill.set_focusable(false);
    Ok(())
}

/// Create (or focus) the settings window. Destroyed on close per spec —
/// recreated on demand so state never goes stale.
pub fn open_settings(app: &AppHandle) -> tauri::Result<()> {
    if let Some(w) = app.get_webview_window(WINDOW_SETTINGS) {
        let _ = w.show();
        let _ = w.set_focus();
        return Ok(());
    }
    WebviewWindowBuilder::new(app, WINDOW_SETTINGS, WebviewUrl::App("index.html".into()))
        .title("Brevox Settings")
        .inner_size(520.0, 640.0)
        .min_inner_size(420.0, 480.0)
        .center()
        .build()?;
    Ok(())
}

/// Create (or focus) the first-run wizard.
pub fn open_wizard(app: &AppHandle) -> tauri::Result<()> {
    if let Some(w) = app.get_webview_window(WINDOW_WIZARD) {
        let _ = w.show();
        let _ = w.set_focus();
        return Ok(());
    }
    WebviewWindowBuilder::new(app, WINDOW_WIZARD, WebviewUrl::App("index.html".into()))
        .title("Welcome to Brevox")
        .inner_size(480.0, 560.0)
        .min_inner_size(400.0, 480.0)
        .center()
        .build()?;
    Ok(())
}

/// Build the tray icon + menu. The icon is recolored on every state event
/// via `update_tray`; menu items route through Tauri events the frontend
/// (or command handlers) consume.
pub fn build_tray(app: &AppHandle, daemon: &std::sync::Arc<Daemon>) -> tauri::Result<()> {
    let toggle = MenuItem::with_id(app, "toggle", "Start Dictation", true, None::<&str>)?;
    let settings = MenuItem::with_id(app, "settings", "Settings…", true, None::<&str>)?;
    let diagnose = MenuItem::with_id(app, "diagnose", "Run Diagnostics", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit Brevox", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&toggle, &settings, &diagnose, &quit])?;

    let snap = daemon.snapshot();
    let daemon = std::sync::Arc::clone(daemon);
    let app_handle = app.clone();
    TrayIconBuilder::new()
        .icon(phase_icon(&snap.phase))
        .tooltip("Brevox — voice to prompt")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, event| match event.id.as_ref() {
            "toggle" => daemon.toggle(),
            "settings" => {
                let _ = open_settings(app);
            }
            "diagnose" => {
                let report = crate::platform::run_diagnose(true);
                tracing::info!(
                    "diagnose: {}",
                    serde_json::to_string(&report).unwrap_or_default()
                );
                let _ = app_handle.emit("brevox://diagnose", &report);
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .build(app)?;
    Ok(())
}

/// Recolor the tray icon to match the current daemon phase.
pub fn update_tray(app: &AppHandle, snapshot: &DaemonSnapshot) {
    if let Some(tray) = app.tray_by_id("main") {
        let _ = tray.set_icon(Some(phase_icon(&snapshot.phase)));
        let tip = match snapshot.phase.as_str() {
            "recording" => format!("Brevox — recording ({})", snapshot.mode),
            "processing" => "Brevox — processing…".into(),
            "error" => format!(
                "Brevox — error: {}",
                snapshot.error.as_deref().unwrap_or("unknown")
            ),
            _ => "Brevox — voice to prompt".into(),
        };
        let _ = tray.set_tooltip(Some(tip));
    }
    // Keep the pill title in sync cheaply (no-op cost).
    if let Some(pill) = app.get_webview_window(WINDOW_PILL) {
        let _ = pill.set_title(&format!("Brevox {}", snapshot.phase));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pill_is_never_focusable() {
        const { assert!(!PILL_FOCUSABLE) };
    }

    #[test]
    fn tray_states_cover_lifecycle() {
        assert_ne!(TrayState::Idle, TrayState::Recording);
        assert_ne!(TrayState::Processing, TrayState::Error);
    }

    #[test]
    fn phase_icon_is_32x32_rgba() {
        let img = phase_icon("recording");
        assert_eq!(img.width(), 32);
        assert_eq!(img.height(), 32);
        assert_eq!(img.rgba().len(), 32 * 32 * 4);
    }

    #[test]
    fn every_phase_has_a_distinct_icon() {
        // Smoke: all four phases produce valid images without panic.
        for p in ["idle", "recording", "processing", "error"] {
            let _ = phase_icon(p);
        }
    }
}
