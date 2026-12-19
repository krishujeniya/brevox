//! Storage: config.toml (non-secret settings), local history (last 20),
//! API key in the OS keychain via the keyring crate — never plaintext.

use std::path::PathBuf;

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
    /// Global dictation hotkey (tauri accelerator syntax, e.g. "ctrl+shift+space").
    #[serde(default)]
    pub hotkey: Option<String>,
    /// Model ID overrides; None = built-in default.
    #[serde(default)]
    pub live_model: Option<String>,
    #[serde(default)]
    pub batch_model: Option<String>,
    #[serde(default)]
    pub architect_model: Option<String>,
    /// User-defined prompt modes.
    #[serde(default)]
    pub custom_modes: Vec<crate::modes::Mode>,
    /// Optional BCP-47 speech language hints (empty = auto-detect).
    #[serde(default)]
    pub language_codes: Vec<String>,
    /// Opt-in: include focused window title in Stage 2 context (default false).
    #[serde(default)]
    pub include_window_title: Option<bool>,
}

impl Config {
    pub fn auto_paste(&self) -> bool {
        self.auto_paste.unwrap_or(true)
    }
    pub fn clipboard_restore(&self) -> bool {
        self.clipboard_restore.unwrap_or(true)
    }
    pub fn history_enabled(&self) -> bool {
        self.history_enabled.unwrap_or(true)
    }
    pub fn include_window_title(&self) -> bool {
        self.include_window_title.unwrap_or(false)
    }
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

/// Config directory: $XDG_CONFIG_HOME/brevox or ~/.config/brevox.
pub fn config_dir() -> PathBuf {
    if let Ok(xdg) = std::env::var("XDG_CONFIG_HOME") {
        if !xdg.is_empty() {
            return PathBuf::from(xdg).join("brevox");
        }
    }
    let home = std::env::var("HOME").unwrap_or_else(|_| "/tmp".into());
    PathBuf::from(home).join(".config").join("brevox")
}

fn config_path() -> PathBuf {
    config_dir().join("config.toml")
}

fn history_path() -> PathBuf {
    config_dir().join("history.json")
}

/// Load config; missing or corrupt file yields defaults (never fatal).
pub fn load_config() -> Config {
    let path = config_path();
    match std::fs::read_to_string(&path) {
        Ok(text) => toml::from_str(&text).unwrap_or_default(),
        Err(_) => Config::default(),
    }
}

/// Persist config atomically (write tmp + rename).
pub fn save_config(cfg: &Config) -> Result<(), String> {
    let dir = config_dir();
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let text = toml::to_string_pretty(cfg).map_err(|e| e.to_string())?;
    let tmp = dir.join("config.toml.tmp");
    std::fs::write(&tmp, text).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, config_path()).map_err(|e| e.to_string())
}

/// Read local history (newest first).
pub fn load_history() -> Vec<HistoryEntry> {
    match std::fs::read_to_string(history_path()) {
        Ok(text) => serde_json::from_str(&text).unwrap_or_default(),
        Err(_) => Vec::new(),
    }
}

/// Append an entry and persist, capped at HISTORY_CAP (oldest dropped).
pub fn push_history(entry: HistoryEntry) {
    let mut history = load_history();
    history.insert(0, entry);
    history.truncate(HISTORY_CAP);
    if std::fs::create_dir_all(config_dir()).is_ok() {
        if let Ok(text) = serde_json::to_string_pretty(&history) {
            let _ = std::fs::write(history_path(), text);
        }
    }
}

/// Fetch the Gemini API key from the OS keychain.
pub fn get_api_key() -> Option<String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT).ok()?;
    entry.get_password().ok().filter(|s| !s.trim().is_empty())
}

/// Store the Gemini API key in the OS keychain.
pub fn set_api_key(key: &str) -> Result<(), String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT)
        .map_err(|e| format!("keyring unavailable: {e}"))?;
    entry
        .set_password(key.trim())
        .map_err(|e| format!("keyring write failed: {e}"))
}

/// Remove the API key from the keychain.
pub fn clear_api_key() {
    if let Ok(entry) = keyring::Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT) {
        let _ = entry.delete_credential();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn config_defaults_are_safe() {
        let c = Config::default();
        assert!(c.custom_vocabulary.is_empty());
        assert!(c.per_app_overrides.is_empty());
        assert!(c.auto_paste());
        assert!(c.clipboard_restore());
        assert!(c.history_enabled());
        assert!(!c.include_window_title());
        assert!(c.language_codes.is_empty());
    }

    #[test]
    fn history_cap_is_20() {
        assert_eq!(HISTORY_CAP, 20);
    }

    #[test]
    fn config_round_trips_via_toml() {
        let c = Config {
            active_mode: Some("cli-agent".into()),
            custom_vocabulary: vec!["tokio".into()],
            ..Config::default()
        };
        let text = toml::to_string_pretty(&c).unwrap();
        let back: Config = toml::from_str(&text).unwrap();
        assert_eq!(back.active_mode.as_deref(), Some("cli-agent"));
        assert_eq!(back.custom_vocabulary, vec!["tokio".to_string()]);
    }
}
