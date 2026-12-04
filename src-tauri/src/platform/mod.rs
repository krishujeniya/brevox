//! Platform layer: active-window detection, terminal-aware paste,
//! clipboard save/restore, per-app overrides, input backends per compositor.
//!
//! Wayland: wtype (wlroots) or ydotool (compositor-agnostic); NEVER enigo's
//! experimental Wayland backends. X11/macOS/Windows: enigo.

/// Detected paste shortcut for the focused application.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PasteShortcut {
    CtrlShiftV,
    CmdV,
    CtrlV,
}

/// Active window info at paste time.
#[derive(Debug, Clone)]
pub struct ActiveWindow {
    pub app_name: String,
    pub title: Option<String>,
    pub is_terminal: bool,
}

/// Decide the paste keystroke for a given window on a given OS.
pub fn decide_paste_shortcut(window: &ActiveWindow, is_macos: bool) -> PasteShortcut {
    if is_macos {
        return PasteShortcut::CmdV;
    }
    if window.is_terminal {
        PasteShortcut::CtrlShiftV
    } else {
        PasteShortcut::CtrlV
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn terminals_get_ctrl_shift_v_on_linux() {
        let term = ActiveWindow {
            app_name: "kitty".into(),
            title: None,
            is_terminal: true,
        };
        assert_eq!(decide_paste_shortcut(&term, false), PasteShortcut::CtrlShiftV);
    }

    #[test]
    fn editors_get_ctrl_v_on_linux() {
        let ed = ActiveWindow {
            app_name: "code".into(),
            title: None,
            is_terminal: false,
        };
        assert_eq!(decide_paste_shortcut(&ed, false), PasteShortcut::CtrlV);
    }

    #[test]
    fn macos_always_cmd_v() {
        let term = ActiveWindow {
            app_name: "iTerm2".into(),
            title: None,
            is_terminal: true,
        };
        assert_eq!(decide_paste_shortcut(&term, true), PasteShortcut::CmdV);
    }
}
