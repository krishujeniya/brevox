//! Platform layer: active-window detection, terminal-aware paste,
//! clipboard save/restore, per-app overrides, input backends per compositor.
//!
//! Wayland: wtype (wlroots) or ydotool (compositor-agnostic); NEVER enigo's
//! experimental Wayland backends. X11/macOS/Windows: enigo.

pub mod detect;
pub mod diagnose;
pub mod input;

pub use detect::{active_window, is_terminal_app, session_info, SessionInfo};
pub use diagnose::{run_diagnose, DiagnoseReport};
pub use input::{decide_paste_shortcut, paste_text, InputBackend, PasteError, PasteShortcut};

/// Active window info at paste time.
#[derive(Debug, Clone)]
pub struct ActiveWindow {
    pub app_name: String,
    pub title: Option<String>,
    pub is_terminal: bool,
}

#[cfg(test)]
mod tests {
    use super::input::PasteShortcut;
    use super::ActiveWindow;

    #[test]
    fn terminals_get_ctrl_shift_v_on_linux() {
        let term = ActiveWindow {
            app_name: "kitty".into(),
            title: None,
            is_terminal: true,
        };
        assert_eq!(
            super::input::decide_paste_shortcut(&term, &[], false),
            PasteShortcut::CtrlShiftV
        );
    }

    #[test]
    fn editors_get_ctrl_v_on_linux() {
        let ed = ActiveWindow {
            app_name: "code".into(),
            title: None,
            is_terminal: false,
        };
        assert_eq!(
            super::input::decide_paste_shortcut(&ed, &[], false),
            PasteShortcut::CtrlV
        );
    }

    #[test]
    fn macos_always_cmd_v() {
        let term = ActiveWindow {
            app_name: "iTerm2".into(),
            title: None,
            is_terminal: true,
        };
        assert_eq!(
            super::input::decide_paste_shortcut(&term, &[], true),
            PasteShortcut::CmdV
        );
    }

    #[test]
    fn per_app_override_wins() {
        let ed = ActiveWindow {
            app_name: "hyper".into(),
            title: None,
            is_terminal: false,
        };
        // User marked "hyper" as a terminal app.
        assert_eq!(
            super::input::decide_paste_shortcut(&ed, &["hyper".to_string()], false),
            PasteShortcut::CtrlShiftV
        );
    }
}
