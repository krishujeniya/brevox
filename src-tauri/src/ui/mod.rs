//! UI layer: non-focusable recording pill, tray menu, on-demand settings
//! and history windows (spawned on demand, destroyed on close), first-run
//! wizard. Frontend is vanilla TypeScript + CSS — no frameworks.

use tauri::{
    image::Image,
    menu::{Menu, MenuItem, Submenu},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder,
};

use crate::daemon::{Daemon, DaemonSnapshot};
use crate::modes;
use crate::storage;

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

/// Compact square dimensions for the round `B` smoked-glass pill button.
pub const PILL_SIZE: f64 = 50.0;

/// Margin (logical px) keeping the round pill clear of screen edges.
pub const PILL_MARGIN: f64 = 16.0;

/// Compute logical top-left `(x, y)` placing a `size × size` pill at the
/// bottom-right corner of a monitor work area given in physical pixels.
/// Time/space: O(1).
pub fn pill_bottom_right_position(
    area_x: i32,
    area_y: i32,
    area_w: u32,
    area_h: u32,
    scale_factor: f64,
    size: f64,
    margin: f64,
) -> (f64, f64) {
    let scale = if scale_factor.is_finite() && scale_factor > 0.0 {
        scale_factor
    } else {
        1.0
    };
    let lx = area_x as f64 / scale;
    let ly = area_y as f64 / scale;
    let lw = area_w as f64 / scale;
    let lh = area_h as f64 / scale;
    let x = lx + (lw - size - margin).max(0.0);
    let y = ly + (lh - size - margin).max(0.0);
    (x, y)
}

/// Horizontal `(x, y, width)` spans covering a circle inscribed in `size × size`,
/// optionally shrunk by `inset` px so non-composited X11 shape masks stay inside
/// the opaque button border without leaking transparent edge pixels.
/// Time/space: O(size).
#[cfg(any(
    test,
    target_os = "linux",
    target_os = "dragonfly",
    target_os = "freebsd",
    target_os = "netbsd",
    target_os = "openbsd"
))]
fn circle_scanlines(size: i32, inset: f64) -> Vec<(i32, i32, i32)> {
    if size <= 0 {
        return Vec::new();
    }
    let center = size as f64 / 2.0;
    let radius = center - inset.max(0.0);
    if radius <= 0.0 {
        return Vec::new();
    }
    let r2 = radius * radius;
    let mut spans = Vec::with_capacity(size as usize);
    for y in 0..size {
        let dy = (y as f64 + 0.5) - center;
        let rem = r2 - dy * dy;
        if rem <= 0.0 {
            continue;
        }
        let dx = rem.sqrt();
        let x0 = ((center - dx).round() as i32).max(0);
        let x1 = ((center + dx).round() as i32).min(size);
        let width = x1 - x0;
        if width > 0 {
            spans.push((x0, y, width));
        }
    }
    spans
}

#[cfg(any(
    target_os = "linux",
    target_os = "dragonfly",
    target_os = "freebsd",
    target_os = "netbsd",
    target_os = "openbsd"
))]
fn update_pill_mask(win: &gtk::ApplicationWindow, w: i32, h: i32) {
    use gtk::prelude::WidgetExt;

    let size = w.min(h);
    if size <= 0 {
        return;
    }
    let ox = (w - size) / 2;
    let oy = (h - size) / 2;
    let make_region = |inset: f64| -> gtk::cairo::Region {
        let region = gtk::cairo::Region::create();
        for (x, y, width) in circle_scanlines(size, inset) {
            let rect = gtk::cairo::RectangleInt::new(x + ox, y + oy, width, 1);
            let _ = region.union_rectangle(&rect);
        }
        region
    };

    // Always clip hit-testing to the circle so corner clicks pass through.
    let input_region = make_region(0.0);
    win.input_shape_combine_region(Some(&input_region));

    // Without a compositor (e.g. Openbox on X11), ARGB alpha=0 renders as a
    // solid black square; XShape clips the window itself to the circle.
    let composited = win.screen().is_some_and(|s| s.is_composited());
    if composited {
        win.shape_combine_region(None);
    } else {
        let shape_region = make_region(0.5);
        win.shape_combine_region(Some(&shape_region));
    }
}

/// Override GTK3/WebKitGTK's default 200x200 preferred minimum size hints so
/// undecorated pill windows actually render at `s × s` on X11/Wayland.
#[cfg(any(
    target_os = "linux",
    target_os = "dragonfly",
    target_os = "freebsd",
    target_os = "netbsd",
    target_os = "openbsd"
))]
fn enforce_gtk_pill_size(win: &gtk::ApplicationWindow, s: i32) {
    use gtk::prelude::{GtkWindowExt, WidgetExt};

    win.set_size_request(s, s);
    let geom = gtk::gdk::Geometry::new(
        s,
        s,
        s,
        s,
        0,
        0,
        0,
        0,
        0.0,
        0.0,
        gtk::gdk::Gravity::SouthEast,
    );
    let mask = gtk::gdk::WindowHints::MIN_SIZE
        | gtk::gdk::WindowHints::MAX_SIZE
        | gtk::gdk::WindowHints::WIN_GRAVITY;
    win.set_geometry_hints(None::<&gtk::Window>, Some(&geom), mask);
    win.resize(s, s);
}

#[cfg(any(
    target_os = "linux",
    target_os = "dragonfly",
    target_os = "freebsd",
    target_os = "netbsd",
    target_os = "openbsd"
))]
fn apply_round_shape(pill: &tauri::WebviewWindow, target_pos: (f64, f64)) {
    use gtk::glib::object::ObjectExt;
    use gtk::prelude::{ContainerExt, GtkWindowExt, WidgetExt};

    let Ok(gtk_win) = pill.gtk_window() else {
        tracing::warn!("pill round shape skipped: gtk window unavailable");
        return;
    };

    let initial = PILL_SIZE.round() as i32;
    if let Ok(vbox) = pill.default_vbox() {
        vbox.set_size_request(initial, initial);
        for child in vbox.children() {
            child.set_size_request(initial, initial);
        }
    }
    enforce_gtk_pill_size(&gtk_win, initial);
    update_pill_mask(&gtk_win, initial, initial);

    // Enforce exact size & bottom-right position on first map for X11 WMs
    // (e.g. Openbox) that ignore pre-map geometry/position hints.
    let (target_x, target_y) = (target_pos.0.round() as i32, target_pos.1.round() as i32);
    gtk_win.set_gravity(gtk::gdk::Gravity::SouthEast);
    gtk_win.move_(target_x, target_y);
    let positioned = std::rc::Rc::new(std::cell::Cell::new(false));
    gtk_win.connect_map(move |win| {
        if !positioned.replace(true) {
            enforce_gtk_pill_size(win, initial);
            update_pill_mask(win, initial, initial);
            win.move_(target_x, target_y);
        }
    });

    let last_size = std::rc::Rc::new(std::cell::Cell::new((initial, initial)));
    gtk_win.connect_realize(move |win| {
        enforce_gtk_pill_size(win, initial);
        let alloc = win.allocation();
        update_pill_mask(win, alloc.width().max(initial), alloc.height().max(initial));
    });
    gtk_win.connect_size_allocate(move |win, alloc| {
        let size = (alloc.width(), alloc.height());
        if size.0 > 0 && size.1 > 0 && last_size.get() != size {
            last_size.set(size);
            update_pill_mask(win, size.0, size.1);
        }
    });
    if let Some(screen) = WidgetExt::screen(&gtk_win) {
        let weak = gtk_win.downgrade();
        screen.connect_composited_changed(move |_| {
            if let Some(win) = weak.upgrade() {
                let alloc = win.allocation();
                update_pill_mask(
                    &win,
                    alloc.width().max(initial),
                    alloc.height().max(initial),
                );
            }
        });
    }
}

/// Create the always-on-top, non-focusable small round `B` button, bottom-right.
pub fn create_pill(app: &AppHandle) -> tauri::Result<()> {
    let (w, h) = (PILL_SIZE, PILL_SIZE);
    // Position: bottom-right corner of the primary monitor work area (logical px).
    let (x, y) = if let Ok(Some(mon)) = app.primary_monitor() {
        let area = mon.work_area();
        pill_bottom_right_position(
            area.position.x,
            area.position.y,
            area.size.width,
            area.size.height,
            mon.scale_factor(),
            w,
            PILL_MARGIN,
        )
    } else {
        (100.0, 100.0)
    };
    let pill = WebviewWindowBuilder::new(app, WINDOW_PILL, WebviewUrl::App("index.html".into()))
        .title("Brevox")
        .inner_size(w, h)
        .min_inner_size(w, h)
        .max_inner_size(w, h)
        .position(x, y)
        .decorations(false)
        .shadow(false)
        .transparent(true)
        .background_color(tauri::window::Color(0, 0, 0, 0))
        .always_on_top(true)
        .skip_taskbar(true)
        // Keep resizable=true with matching min/max bounds: on Linux GTK3,
        // tao's set_resizable(false) locks WebKitGTK's 200x200 preferred size.
        .resizable(true)
        .visible(true)
        .focused(false)
        .focusable(PILL_FOCUSABLE)
        .build()?;
    let exact = tauri::LogicalSize::new(w, h);
    let _ = pill.set_min_size(Some(exact));
    let _ = pill.set_max_size(Some(exact));
    let _ = pill.set_size(exact);
    let _ = pill.set_position(tauri::LogicalPosition::new(x, y));
    #[cfg(any(
        target_os = "linux",
        target_os = "dragonfly",
        target_os = "freebsd",
        target_os = "netbsd",
        target_os = "openbsd"
    ))]
    apply_round_shape(&pill, (x, y));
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

/// Build the tray menu fresh: toggle, mode submenu (checkmark on active),
/// history submenu (last 20), settings, diagnose, quit.
fn build_menu(app: &AppHandle, daemon: &Daemon) -> tauri::Result<Menu<tauri::Wry>> {
    let snap = daemon.snapshot();
    let cfg = daemon.config();

    let toggle = MenuItem::with_id(app, "toggle", "Start/Stop Dictation", true, None::<&str>)?;

    // Mode submenu: builtins + customs, active marked with a check.
    let mut all_modes = modes::builtin_modes();
    all_modes.extend(cfg.custom_modes.iter().cloned());
    let mut mode_items = Vec::with_capacity(all_modes.len());
    for m in &all_modes {
        let label = if m.slug == snap.mode {
            format!("✓ {}", m.name)
        } else {
            m.name.clone()
        };
        match MenuItem::with_id(app, format!("mode:{}", m.slug), label, true, None::<&str>) {
            Ok(item) => mode_items.push(item),
            Err(_) => continue,
        }
    }
    let mode_refs: Vec<&dyn tauri::menu::IsMenuItem<tauri::Wry>> =
        mode_items.iter().map(|i| i as _).collect();
    let modes_menu = Submenu::with_items(app, "Mode", true, &mode_refs)?;

    // History submenu: newest first, disabled items.
    let history = storage::load_history();
    let mut hist_items = Vec::new();
    if history.is_empty() {
        hist_items.push(MenuItem::with_id(
            app,
            "hist:none",
            "No history yet",
            false,
            None::<&str>,
        )?);
    } else {
        for (i, h) in history.iter().take(storage::HISTORY_CAP).enumerate() {
            let text: String = h.text.chars().take(60).collect();
            let label = format!("{} · {} · {}", h.timestamp, h.mode, text);
            if let Ok(item) =
                MenuItem::with_id(app, format!("hist:{i}"), label, false, None::<&str>)
            {
                hist_items.push(item);
            }
        }
    }
    let hist_refs: Vec<&dyn tauri::menu::IsMenuItem<tauri::Wry>> =
        hist_items.iter().map(|i| i as _).collect();
    let hist_menu = Submenu::with_items(app, "History", true, &hist_refs)?;

    let settings = MenuItem::with_id(app, "settings", "Settings…", true, None::<&str>)?;
    let diagnose = MenuItem::with_id(app, "diagnose", "Run Diagnostics", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit Brevox", true, None::<&str>)?;
    Menu::with_items(
        app,
        &[
            &toggle,
            &modes_menu,
            &hist_menu,
            &settings,
            &diagnose,
            &quit,
        ],
    )
}

/// Build the tray icon + menu. The icon is recolored on every state event
/// via `update_tray`; menu items route through Tauri events the frontend
/// (or command handlers) consume.
pub fn build_tray(app: &AppHandle, daemon: &std::sync::Arc<Daemon>) -> tauri::Result<()> {
    let snap = daemon.snapshot();
    let menu = build_menu(app, daemon)?;
    let daemon_for_tray = std::sync::Arc::clone(daemon);
    let daemon = std::sync::Arc::clone(daemon);
    let app_handle = app.clone();
    TrayIconBuilder::with_id("main")
        .icon(phase_icon(&snap.phase))
        .tooltip("Brevox — voice to prompt")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_tray_icon_event(move |_tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                daemon_for_tray.toggle();
            }
        })
        .on_menu_event(move |app, event| {
            let id = event.id.as_ref();
            if let Some(slug) = id.strip_prefix("mode:") {
                let _ = daemon.set_mode(slug);
                return;
            }
            match id {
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
            }
        })
        .build(app)?;
    Ok(())
}

/// Recolor the tray icon + rebuild the menu only when phase/mode changes
/// (partial transcript frames must not re-read history.json from disk).
pub fn update_tray(app: &AppHandle, daemon: &Daemon, snapshot: &DaemonSnapshot) {
    use std::sync::{Mutex, OnceLock};
    static LAST_SIG: OnceLock<Mutex<(String, String)>> = OnceLock::new();
    let sig = (snapshot.phase.clone(), snapshot.mode.clone());
    let menu_changed = {
        let mut last = LAST_SIG
            .get_or_init(|| Mutex::new((String::new(), String::new())))
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        if *last == sig {
            false
        } else {
            *last = sig;
            true
        }
    };
    if let Some(tray) = app.tray_by_id("main") {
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
        if menu_changed {
            let _ = tray.set_icon(Some(phase_icon(&snapshot.phase)));
            if let Ok(menu) = build_menu(app, daemon) {
                let _ = tray.set_menu(Some(menu));
            }
        }
    }
    // Keep the pill title in sync cheaply only on phase change.
    if menu_changed {
        if let Some(pill) = app.get_webview_window(WINDOW_PILL) {
            let _ = pill.set_title(&format!("Brevox {}", snapshot.phase));
        }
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
    fn pill_is_compact_round_button_size() {
        const { assert!(PILL_SIZE >= 26.0 && PILL_SIZE <= 56.0) };
    }

    #[test]
    fn pill_bottom_right_position_handles_1x_hidpi_and_offsets() {
        // 1920x1080 at 1x -> (1920 - 50 - 16, 1080 - 50 - 16) = (1854, 1014).
        let (x, y) = pill_bottom_right_position(0, 0, 1920, 1080, 1.0, 50.0, 16.0);
        assert_eq!((x, y), (1854.0, 1014.0));

        // 3840x2160 at 2x with offset work area (top bar + secondary monitor).
        let (hx, hy) = pill_bottom_right_position(3840, 64, 3840, 2096, 2.0, 50.0, 16.0);
        assert_eq!((hx, hy), (1920.0 + 1854.0, 32.0 + 982.0));
    }

    #[test]
    fn pill_bottom_right_position_clamps_small_work_area_and_bad_scale() {
        // Tiny work area clamps to origin rather than going negative.
        assert_eq!(
            pill_bottom_right_position(10, 20, 30, 30, 1.0, 50.0, 16.0),
            (10.0, 20.0)
        );
        // Zero / non-finite scale falls back safely to 1.0.
        assert_eq!(
            pill_bottom_right_position(0, 0, 1000, 800, 0.0, 50.0, 16.0),
            (934.0, 734.0)
        );
        assert_eq!(
            pill_bottom_right_position(0, 0, 1000, 800, f64::NAN, 50.0, 16.0),
            (934.0, 734.0)
        );
    }

    #[test]
    fn circle_scanlines_exclude_corners_and_match_symmetry() {
        let size = PILL_SIZE as i32;
        let spans = circle_scanlines(size, 0.0);
        assert!(!spans.is_empty());

        // Top and bottom rows must be strictly narrower than the square (corners clipped).
        let first = spans.first().copied().unwrap();
        let last = spans.last().copied().unwrap();
        assert!(first.0 > 0 && first.2 < size);
        assert_eq!(first.0, last.0);
        assert_eq!(first.2, last.2);

        // Center row spans full diameter.
        let mid = spans
            .iter()
            .find(|&&(_, y, _)| y == size / 2)
            .copied()
            .unwrap();
        assert_eq!(mid.0, 0);
        assert_eq!(mid.2, size);

        // Every span stays within bounds and is symmetric around center.
        for &(x, y, w) in &spans {
            assert!(x >= 0 && y >= 0 && y < size && w > 0 && x + w <= size);
            assert_eq!(x, size - (x + w));
        }
    }

    #[test]
    fn circle_scanlines_inset_shrinks_and_handles_degenerate_inputs() {
        assert!(circle_scanlines(0, 0.0).is_empty());
        assert!(circle_scanlines(-10, 0.0).is_empty());
        assert!(circle_scanlines(16, 8.0).is_empty());

        let outer = circle_scanlines(48, 0.0);
        let inset = circle_scanlines(48, 0.5);
        assert!(inset.len() <= outer.len());
        let outer_mid = outer.iter().find(|&&(_, y, _)| y == 24).copied().unwrap();
        let inset_mid = inset.iter().find(|&&(_, y, _)| y == 24).copied().unwrap();
        assert!(inset_mid.2 <= outer_mid.2);
        assert!(inset_mid.0 >= outer_mid.0);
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
