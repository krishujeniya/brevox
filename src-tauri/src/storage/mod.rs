//! Storage: config.toml (non-secret settings), local history (last 20),
//! API key in the OS keychain via the keyring crate — never plaintext.

use serde::{Deserialize, Serialize};

/// On-disk configuration (no secrets).
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Config {
    pub active_mode: Option<String>,
    pub custom_vocabulary: Vec<String>,
    pub auto_paste: Option<bool>,
    pub clipboard_restore: Option<bool>,
    pub history_enabled: Option<bool>,
    pub per_app_overrides: std::collections::HashMap<String, String>,
}

/// History entry (local only, capped at 20).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HistoryEntry {
    pub timestamp: String,
    pub mode: String,
    pub text: String,
}

/// Maximum retained history entries.
pub const HISTORY_CAP: usize = 20;

/// Keychain service/account identifiers for the Gemini API key.
pub const KEYRING_SERVICE: &str = "dev.brevox.app";
pub const KEYRING_ACCOUNT: &str = "gemini-api-key";

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn config_defaults_are_safe() {
        let c = Config::default();
        assert!(c.custom_vocabulary.is_empty());
        assert!(c.per_app_overrides.is_empty());
    }

    #[test]
    fn history_cap_is_20() {
        assert_eq!(HISTORY_CAP, 20);
    }
}
