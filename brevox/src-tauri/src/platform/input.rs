//! Paste engine + input backends.
//!
//! Clipboard save -> write prompt -> simulate paste -> ~100 ms -> restore.
//! Wayland: wtype first, then ydotool (needs /dev/uinput write). Never
//! enigo's experimental Wayland backends. X11/macOS/Windows: enigo.

use std::process::Command;
use std::time::Duration;

use super::{detect, ActiveWindow};

/// Paste keystroke chosen for the focused app.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PasteShortcut {
    CtrlShiftV,
    CmdV,
    CtrlV,
}

/// Input simulation backend selected for this session.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum InputBackend {
    /// enigo on X11, macOS, Windows.
    Enigo,
    /// wtype — wlroots compositors (Sway, Hyprland, niri, river, labwc, COSMIC).
    Wtype,
    /// ydotool — compositor-agnostic via /dev/uinput (needs ydotoold or perms).
    Ydotool,
}

/// Choose the input backend for the current session.
pub fn select_backend() -> InputBackend {
    let info = detect::session_info();
    match info.session_type.as_str() {
        "wayland" => {
            if command_exists("wtype") {
                InputBackend::Wtype
            } else if command_exists("ydotool") && uinput_writable() {
                InputBackend::Ydotool
            } else {
                // Last resort: enigo may still work on some compositors, but
                // callers should surface the diagnose warning.
                InputBackend::Enigo
            }
        }
        _ => InputBackend::Enigo,
    }
}

pub(crate) fn command_exists_pub(cmd: &str) -> bool {
    command_exists(cmd)
}

pub(crate) fn uinput_writable_pub() -> bool {
    uinput_writable()
}

fn command_exists(cmd: &str) -> bool {
    let p = std::path::Path::new(cmd);
    if p.components().count() > 1 {
        return is_executable_candidate(p);
    }
    let Some(path_os) = std::env::var_os("PATH") else {
        return false;
    };
    std::env::split_paths(&path_os).any(|dir| is_executable_candidate(&dir.join(cmd)))
}

fn is_executable_candidate(path: &std::path::Path) -> bool {
    #[cfg(not(windows))]
    {
        is_executable_file(path)
    }
    #[cfg(windows)]
    {
        if is_executable_file(path) {
            return true;
        }
        if path.extension().is_none() {
            let pathext =
                std::env::var("PATHEXT").unwrap_or_else(|_| ".COM;.EXE;.BAT;.CMD".to_string());
            return pathext.split(';').filter(|e| !e.is_empty()).any(|ext| {
                let ext = ext.trim_start_matches('.');
                is_executable_file(&path.with_extension(ext))
            });
        }
        false
    }
}

fn is_executable_file(path: &std::path::Path) -> bool {
    let Ok(meta) = std::fs::metadata(path) else {
        return false;
    };
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        meta.is_file() && (meta.permissions().mode() & 0o111 != 0)
    }
    #[cfg(not(unix))]
    {
        meta.is_file()
    }
}

fn uinput_writable() -> bool {
    #[cfg(unix)]
    {
        std::fs::OpenOptions::new()
            .write(true)
            .open("/dev/uinput")
            .is_ok()
    }
    #[cfg(not(unix))]
    {
        false
    }
}

/// Decide the paste keystroke. `terminal_overrides` is the user-managed
/// per-app list; the built-in DEFAULT_TERMINALS always applies.
pub fn decide_paste_shortcut(
    window: &ActiveWindow,
    terminal_overrides: &[String],
    is_macos: bool,
) -> PasteShortcut {
    if is_macos {
        return PasteShortcut::CmdV;
    }
    if window.is_terminal || detect::is_terminal_app(&window.app_name, terminal_overrides) {
        PasteShortcut::CtrlShiftV
    } else {
        PasteShortcut::CtrlV
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum ChordAction {
    Press,
    Click,
    Release,
}

/// Press `mods` in order, click `key`, then release every pressed modifier
/// in reverse order even if a press or click fails (prevents stuck keys).
fn execute_chord<K: Copy, E>(
    mods: &[K],
    key: K,
    mut send: impl FnMut(K, ChordAction) -> Result<(), E>,
) -> Result<(), E> {
    let mut pressed = Vec::with_capacity(mods.len());
    let mut result = Ok(());
    for &m in mods {
        if let Err(e) = send(m, ChordAction::Press) {
            result = Err(e);
            break;
        }
        pressed.push(m);
    }
    if result.is_ok() {
        result = send(key, ChordAction::Click);
    }
    for m in pressed.into_iter().rev() {
        let rel = send(m, ChordAction::Release);
        if result.is_ok() {
            result = rel;
        }
    }
    result
}

/// Simulate the chosen paste keystroke via enigo (X11/macOS/Windows).
fn paste_via_enigo(shortcut: PasteShortcut) -> Result<(), PasteError> {
    use enigo::{Direction, Enigo, Key, Keyboard, Settings};

    let mut enigo =
        Enigo::new(&Settings::default()).map_err(|e| PasteError::Input(e.to_string()))?;
    let (mods, key): (&[Key], Key) = match shortcut {
        PasteShortcut::CtrlShiftV => (&[Key::Control, Key::Shift], Key::Unicode('v')),
        PasteShortcut::CtrlV => (&[Key::Control], Key::Unicode('v')),
        PasteShortcut::CmdV => (&[Key::Meta], Key::Unicode('v')),
    };
    execute_chord(mods, key, |k, action| {
        let dir = match action {
            ChordAction::Press => Direction::Press,
            ChordAction::Click => Direction::Click,
            ChordAction::Release => Direction::Release,
        };
        enigo.key(k, dir)
    })
    .map_err(|e| PasteError::Input(e.to_string()))
}

/// Paste via wtype (Wayland wlroots): types the text literally.
fn paste_via_wtype(text: &str) -> Result<(), PasteError> {
    let out = Command::new("wtype")
        .arg("--")
        .arg(text)
        .output()
        .map_err(|e| PasteError::Input(format!("wtype spawn failed: {e}")))?;
    if out.status.success() {
        Ok(())
    } else {
        Err(PasteError::Input(format!(
            "wtype exited {}: {}",
            out.status,
            String::from_utf8_lossy(&out.stderr).trim()
        )))
    }
}

/// Paste via ydotool type (Wayland, compositor-agnostic).
fn paste_via_ydotool(text: &str) -> Result<(), PasteError> {
    let out = Command::new("ydotool")
        .args(["type", "--", text])
        .output()
        .map_err(|e| PasteError::Input(format!("ydotool spawn failed: {e}")))?;
    if out.status.success() {
        Ok(())
    } else {
        Err(PasteError::Input(format!(
            "ydotool exited {}: {}",
            out.status,
            String::from_utf8_lossy(&out.stderr).trim()
        )))
    }
}

/// Full paste flow: save clipboard -> write text -> simulate paste ->
/// wait ~100 ms -> restore original clipboard (toggleable by caller).
pub fn paste_text(
    text: &str,
    shortcut: PasteShortcut,
    backend: InputBackend,
    restore_clipboard: bool,
) -> Result<(), PasteError> {
    let mut clipboard =
        arboard::Clipboard::new().map_err(|e| PasteError::Clipboard(e.to_string()))?;
    let saved = clipboard.get_text().ok();

    clipboard
        .set_text(text.to_string())
        .map_err(|e| PasteError::Clipboard(e.to_string()))?;

    // Give the clipboard write and physical hotkey release a beat to settle.
    std::thread::sleep(Duration::from_millis(60));

    let result = match backend {
        InputBackend::Wtype => paste_via_wtype(text),
        InputBackend::Ydotool => paste_via_ydotool(text),
        InputBackend::Enigo => paste_via_enigo(shortcut),
    };

    std::thread::sleep(Duration::from_millis(200));

    if restore_clipboard {
        if let Some(orig) = saved {
            let _ = clipboard.set_text(orig);
        }
    }
    result
}

#[derive(Debug, thiserror::Error)]
pub enum PasteError {
    #[error("clipboard error: {0}")]
    Clipboard(String),
    #[error("input simulation error: {0}")]
    Input(String),
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn backend_selection_is_total() {
        // Whatever the session, a backend is always returned.
        let b = select_backend();
        assert!(matches!(
            b,
            InputBackend::Enigo | InputBackend::Wtype | InputBackend::Ydotool
        ));
    }

    #[test]
    fn decision_matrix_override_precedence() {
        let w = ActiveWindow {
            app_name: "code".into(),
            title: None,
            is_terminal: false,
        };
        let overrides = vec!["code".to_string()];
        // Explicit user terminal override beats the editor default.
        assert_eq!(
            decide_paste_shortcut(&w, &overrides, false),
            PasteShortcut::CtrlShiftV
        );
    }

    #[test]
    fn execute_chord_releases_pressed_modifiers_on_error() {
        let mut events = Vec::new();
        let res: Result<(), &str> = execute_chord(&["ctrl", "shift"], "v", |k, action| {
            let prefix = match action {
                ChordAction::Press => "+",
                ChordAction::Click => "!",
                ChordAction::Release => "-",
            };
            events.push(format!("{prefix}{k}"));
            if action == ChordAction::Click {
                Err("click failed")
            } else {
                Ok(())
            }
        });
        assert_eq!(res, Err("click failed"));
        assert_eq!(events, vec!["+ctrl", "+shift", "!v", "-shift", "-ctrl"]);

        let mut events2 = Vec::new();
        let res2: Result<(), &str> = execute_chord(&["ctrl", "shift"], "v", |k, action| {
            let prefix = match action {
                ChordAction::Press => "+",
                ChordAction::Click => "!",
                ChordAction::Release => "-",
            };
            events2.push(format!("{prefix}{k}"));
            if action == ChordAction::Press && k == "shift" {
                Err("press failed")
            } else {
                Ok(())
            }
        });
        assert_eq!(res2, Err("press failed"));
        assert_eq!(events2, vec!["+ctrl", "+shift", "-ctrl"]);
    }

    #[test]
    fn command_exists_self_check() {
        #[cfg(unix)]
        assert!(command_exists("sh"));
        #[cfg(windows)]
        assert!(command_exists("cmd"));
        assert!(!command_exists("definitely-not-a-real-brevox-cmd-xyz"));
    }
}
