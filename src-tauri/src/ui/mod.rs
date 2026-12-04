//! UI layer: non-focusable recording pill, tray menu, on-demand settings
//! and history windows (spawned on demand, destroyed on close), first-run
//! wizard. Frontend is vanilla TypeScript + CSS — no frameworks.

/// Window identifiers used across the app.
pub const WINDOW_MAIN: &str = "main";
pub const WINDOW_PILL: &str = "pill";
pub const WINDOW_SETTINGS: &str = "settings";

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
}
