//! Active-window detection and session/compositor detection.
//!
//! X11: query via xdotool/xprop when present. Wayland: wlr-foreign-toplevel
//! is compositor-specific; we report the compositor and fall back to the
//! manual terminal list. Never crashes — every probe degrades gracefully.

#[cfg(target_os = "linux")]
use std::process::Command;

use super::ActiveWindow;

/// Terminals that need Ctrl+Shift+V (or Cmd+V on macOS) instead of Ctrl+V.
/// Ships as the default manual list; users extend via settings.
pub const DEFAULT_TERMINALS: &[&str] = &[
    "kitty",
    "alacritty",
    "wezterm",
    "gnome-terminal",
    "konsole",
    "foot",
    "ghostty",
    "iterm",
    "terminal",
    "windowsterminal",
    "warp",
    "tilix",
    "terminator",
    "xfce4-terminal",
    "lxterminal",
    "st",
    "urxvt",
];

/// Detected session/compositor facts.
#[derive(Debug, Clone)]
pub struct SessionInfo {
    /// "x11", "wayland", "macos", "windows", or "unknown".
    pub session_type: String,
    /// Compositor/desktop hint (e.g. "sway", "gnome", "kde").
    pub desktop: String,
    /// Whether a wlroots compositor is likely (wtype may work).
    pub wlroots_hint: bool,
}

/// Read session type from the environment.
pub fn session_info() -> SessionInfo {
    let session_type = std::env::var("XDG_SESSION_TYPE")
        .unwrap_or_else(|_| {
            if cfg!(target_os = "macos") {
                "macos".into()
            } else if cfg!(windows) {
                "windows".into()
            } else {
                "unknown".into()
            }
        })
        .to_lowercase();
    let desktop = std::env::var("XDG_CURRENT_DESKTOP")
        .or_else(|_| std::env::var("DESKTOP_SESSION"))
        .unwrap_or_default()
        .to_lowercase();
    let wlroots = ["sway", "hyprland", "niri", "river", "labwc", "cosmic"]
        .iter()
        .any(|c| desktop.contains(c));
    SessionInfo {
        session_type,
        desktop,
        wlroots_hint: wlroots,
    }
}

/// Is `app_name` a known terminal (case-insensitive substring match)?
pub fn is_terminal_app(app_name: &str, extra_list: &[String]) -> bool {
    let lower = app_name.to_lowercase();
    DEFAULT_TERMINALS
        .iter()
        .copied()
        .chain(extra_list.iter().map(String::as_str))
        .any(|t| lower.contains(t))
}

/// Detect the focused window. X11 uses xdotool/xprop; Wayland and other
/// platforms return a best-effort stub — the manual terminal list and
/// per-app overrides still apply.
pub fn active_window(extra_terminals: &[String]) -> Option<ActiveWindow> {
    let info = session_info();
    match info.session_type.as_str() {
        "x11" => active_window_x11(extra_terminals),
        _ => None, // Wayland/macOS/Windows: adapter lands per-platform; None => safe defaults
    }
}

#[cfg(target_os = "linux")]
fn active_window_x11(extra_terminals: &[String]) -> Option<ActiveWindow> {
    // xdotool getactivewindow getwindowname + _NET_WM_PID -> comm is the
    // lightest reliable path; absent tools degrade to None.
    let wid = Command::new("xdotool")
        .args(["getactivewindow"])
        .output()
        .ok()
        .filter(|o| o.status.success())?;
    let wid = String::from_utf8_lossy(&wid.stdout).trim().to_string();
    if wid.is_empty() {
        return None;
    }
    let title = Command::new("xdotool")
        .args(["getwindowname", &wid])
        .output()
        .ok()
        .filter(|o| o.status.success())
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .filter(|s| !s.is_empty());
    let app_name = Command::new("xdotool")
        .args(["getwindowpid", &wid])
        .output()
        .ok()
        .filter(|o| o.status.success())
        .and_then(|o| {
            let pid = String::from_utf8_lossy(&o.stdout).trim().to_string();
            Command::new("ps")
                .args(["-o", "comm=", "-p", &pid])
                .output()
                .ok()
                .filter(|o| o.status.success())
                .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        })
        .unwrap_or_else(|| "unknown".into());

    let is_terminal = is_terminal_app(&app_name, extra_terminals);
    Some(ActiveWindow {
        app_name,
        title,
        is_terminal,
    })
}

#[cfg(not(target_os = "linux"))]
fn active_window_x11(_extra: &[String]) -> Option<ActiveWindow> {
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn terminal_matching_is_case_insensitive_substring() {
        assert!(is_terminal_app("kitty", &[]));
        assert!(is_terminal_app("Ghostty", &[]));
        assert!(is_terminal_app("WezTerm-gui", &[]));
        assert!(!is_terminal_app("code", &[]));
        assert!(!is_terminal_app("chromium", &[]));
    }

    #[test]
    fn user_terminal_list_extends_defaults() {
        let extra = vec!["myterm".to_string()];
        assert!(is_terminal_app("myterm-3", &extra));
    }

    #[test]
    fn session_info_never_panics() {
        let s = session_info();
        assert!(!s.session_type.is_empty());
    }
}
