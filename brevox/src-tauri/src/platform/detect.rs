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
    "xterm",
    "rxvt",
    "urxvt",
    "yakuake",
    "guake",
    "tilda",
    "sakura",
    "tabby",
    "hyper",
    "rio",
    "terminology",
    "st",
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
    if let Some(win) = active_window_xdotool(extra_terminals) {
        return Some(win);
    }
    active_window_xprop(extra_terminals)
}

#[cfg(target_os = "linux")]
fn active_window_xdotool(extra_terminals: &[String]) -> Option<ActiveWindow> {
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
        .and_then(|o| pid_to_comm(String::from_utf8_lossy(&o.stdout).trim()))
        .unwrap_or_else(|| "unknown".into());

    let is_terminal = is_terminal_app(&app_name, extra_terminals);
    Some(ActiveWindow {
        app_name,
        title,
        is_terminal,
    })
}

/// Fallback X11 window detection via EWMH properties (`xprop`), used when
/// `xdotool` is not installed.
#[cfg(target_os = "linux")]
fn active_window_xprop(extra_terminals: &[String]) -> Option<ActiveWindow> {
    let root = Command::new("xprop")
        .args(["-root", "_NET_ACTIVE_WINDOW"])
        .output()
        .ok()
        .filter(|o| o.status.success())?;
    let wid = parse_xprop_active_window(&String::from_utf8_lossy(&root.stdout))?;
    let props = Command::new("xprop")
        .args([
            "-id",
            &wid,
            "_NET_WM_PID",
            "WM_CLASS",
            "_NET_WM_NAME",
            "WM_NAME",
        ])
        .output()
        .ok()
        .filter(|o| o.status.success())?;
    let (pid, wm_class, title) = parse_xprop_details(&String::from_utf8_lossy(&props.stdout));
    let app_name = pid
        .as_deref()
        .and_then(pid_to_comm)
        .or_else(|| wm_class.clone())
        .unwrap_or_else(|| "unknown".into());
    let is_terminal = is_terminal_app(&app_name, extra_terminals)
        || wm_class
            .as_deref()
            .is_some_and(|c| is_terminal_app(c, extra_terminals));
    Some(ActiveWindow {
        app_name,
        title,
        is_terminal,
    })
}

#[cfg(target_os = "linux")]
fn pid_to_comm(pid: &str) -> Option<String> {
    let pid = pid.trim();
    if pid.is_empty() {
        return None;
    }
    if let Ok(comm) = std::fs::read_to_string(format!("/proc/{pid}/comm")) {
        let trimmed = comm.trim();
        if !trimmed.is_empty() {
            return Some(trimmed.to_string());
        }
    }
    Command::new("ps")
        .args(["-o", "comm=", "-p", pid])
        .output()
        .ok()
        .filter(|o| o.status.success())
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .filter(|s| !s.is_empty())
}

/// Parse `_NET_ACTIVE_WINDOW(WINDOW): window id # 0x1400007` into `"0x1400007"`.
pub fn parse_xprop_active_window(out: &str) -> Option<String> {
    let hex = out.split('#').nth(1)?.split(',').next()?.trim();
    if hex.is_empty() || hex == "0x0" || !hex.starts_with("0x") {
        return None;
    }
    Some(hex.to_string())
}

/// Parse `(pid, wm_class_instance, title)` from `xprop -id` output.
pub fn parse_xprop_details(out: &str) -> (Option<String>, Option<String>, Option<String>) {
    let mut pid = None;
    let mut wm_class = None;
    let mut net_name = None;
    let mut wm_name = None;

    for line in out.lines() {
        let Some((lhs, rhs)) = line.split_once('=') else {
            continue;
        };
        let key = lhs.split('(').next().unwrap_or("").trim();
        let val = rhs.trim();
        match key {
            "_NET_WM_PID" => {
                let p = val.trim();
                if !p.is_empty() && p.chars().all(|c| c.is_ascii_digit()) {
                    pid = Some(p.to_string());
                }
            }
            "WM_CLASS" => {
                let classes = extract_all_quoted(val);
                if !classes.is_empty() {
                    wm_class = Some(classes.join(" "));
                }
            }
            "_NET_WM_NAME" => {
                net_name = extract_first_quoted(val).filter(|s| !s.is_empty());
            }
            "WM_NAME" => {
                wm_name = extract_first_quoted(val).filter(|s| !s.is_empty());
            }
            _ => {}
        }
    }
    (pid, wm_class, net_name.or(wm_name))
}

fn extract_first_quoted(s: &str) -> Option<String> {
    let start = s.find('"')? + 1;
    let rest = &s[start..];
    let end = rest.find('"')?;
    Some(rest[..end].to_string())
}

fn extract_all_quoted(s: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut rest = s;
    while let Some(start) = rest.find('"') {
        let after = &rest[start + 1..];
        let Some(end) = after.find('"') else {
            break;
        };
        if !after[..end].is_empty() {
            out.push(after[..end].to_string());
        }
        rest = &after[end + 1..];
    }
    out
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

    #[test]
    fn xprop_parsers_extract_terminal_and_window_id() {
        assert_eq!(
            parse_xprop_active_window("_NET_ACTIVE_WINDOW(WINDOW): window id # 0x1400007\n"),
            Some("0x1400007".into())
        );
        assert_eq!(
            parse_xprop_active_window("_NET_ACTIVE_WINDOW(WINDOW): window id # 0x0\n"),
            None
        );
        let sample = concat!(
            "WM_CLASS(STRING) = \"qterminal\", \"qterminal\"\n",
            "_NET_WM_NAME(UTF8_STRING) = \"QTermWidget\"\n",
            "_NET_WM_PID(CARDINAL) = 2002\n",
        );
        let (pid, cls, title) = parse_xprop_details(sample);
        assert_eq!(pid.as_deref(), Some("2002"));
        assert_eq!(cls.as_deref(), Some("qterminal qterminal"));
        assert_eq!(title.as_deref(), Some("QTermWidget"));
        assert!(is_terminal_app(cls.as_deref().unwrap(), &[]));
    }
}
