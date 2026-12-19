//! Tauri commands bridging the frontend to the daemon, config, keychain,
//! and window management.

use std::sync::Arc;

use serde::Serialize;
use tauri::{AppHandle, State};

use crate::daemon::{Daemon, DaemonSnapshot};
use crate::modes;
use crate::platform;
use crate::storage::{self, Config, HistoryEntry};
use crate::ui;

/// Non-secret settings payload for the settings window.
#[derive(Debug, Clone, Serialize)]
pub struct SettingsView {
    pub config: Config,
    pub has_api_key: bool,
    pub modes: Vec<crate::modes::Mode>,
    pub history: Vec<HistoryEntry>,
    pub diagnose: Option<platform::DiagnoseReport>,
    /// Model IDs seen at startup validation (None until first check).
    pub available_models: Option<Vec<String>>,
}

fn settings_view(daemon: &Daemon, with_diagnose: bool) -> SettingsView {
    let cfg = daemon.config();
    SettingsView {
        config: cfg.clone(),
        has_api_key: storage::get_api_key().is_some(),
        modes: {
            let mut m = modes::builtin_modes();
            m.extend(cfg.custom_modes.iter().cloned());
            m
        },
        history: if cfg.history_enabled() {
            storage::load_history()
        } else {
            Vec::new()
        },
        diagnose: if with_diagnose {
            Some(platform::run_diagnose(false))
        } else {
            None
        },
        available_models: daemon.available_models(),
    }
}

#[tauri::command]
pub fn get_snapshot(daemon: State<'_, Arc<Daemon>>) -> DaemonSnapshot {
    daemon.snapshot()
}

#[tauri::command]
pub fn get_settings(daemon: State<'_, Arc<Daemon>>) -> SettingsView {
    settings_view(&daemon, true)
}

#[tauri::command]
pub fn save_settings(daemon: State<'_, Arc<Daemon>>, config: Config) -> Result<(), String> {
    daemon.update_config(config)
}

#[tauri::command]
pub fn set_api_key(key: String) -> Result<(), String> {
    let key = key.trim().to_string();
    if key.len() < 10 {
        return Err("API key looks too short".into());
    }
    storage::set_api_key(&key)
}

#[tauri::command]
pub fn clear_api_key() {
    storage::clear_api_key();
}

#[tauri::command]
pub async fn validate_api_key(daemon: State<'_, Arc<Daemon>>, key: String) -> Result<bool, String> {
    // Lightweight check: GET /v1beta/models must return 200.
    let key = key.trim().to_string();
    if key.is_empty() {
        return Ok(false);
    }
    let url = format!("{}/v1beta/models?pageSize=1", crate::gemini::API_BASE);
    let resp = daemon
        .http_client()
        .get(&url)
        .header("x-goog-api-key", &key)
        .timeout(std::time::Duration::from_secs(15))
        .send()
        .await
        .map_err(|e| e.to_string())?;
    Ok(resp.status().is_success())
}

#[tauri::command]
pub fn set_mode(daemon: State<'_, Arc<Daemon>>, slug: String) -> Result<(), String> {
    daemon.set_mode(&slug)
}

#[tauri::command]
pub fn toggle_dictation(daemon: State<'_, Arc<Daemon>>) {
    daemon.toggle();
}

#[tauri::command]
pub fn stop_dictation(daemon: State<'_, Arc<Daemon>>) {
    daemon.stop();
}

#[tauri::command]
pub fn cancel_dictation(daemon: State<'_, Arc<Daemon>>) {
    daemon.cancel();
}

#[tauri::command]
pub fn open_settings(app: AppHandle) -> Result<(), String> {
    ui::open_settings(&app).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn open_wizard(app: AppHandle) -> Result<(), String> {
    ui::open_wizard(&app).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn run_diagnostics() -> Result<platform::DiagnoseReport, String> {
    tokio::task::spawn_blocking(|| platform::run_diagnose(true))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_history(daemon: State<'_, Arc<Daemon>>) -> Vec<HistoryEntry> {
    if daemon.config().history_enabled() {
        storage::load_history()
    } else {
        Vec::new()
    }
}

/// Fetch all model IDs available to the stored API key (settings picker).
#[tauri::command]
pub async fn fetch_models(daemon: State<'_, Arc<Daemon>>) -> Result<Vec<String>, String> {
    let key = storage::get_api_key().ok_or("no API key configured")?;
    crate::gemini::architect::validate_model_ids_with_client(&daemon.http_client(), &key, &[]).await
}

/// Update the global dictation hotkey: persist config + re-register.
/// Validates the accelerator by attempting registration; rolls back on failure.
#[tauri::command]
pub fn set_hotkey(
    app: AppHandle,
    daemon: State<'_, Arc<Daemon>>,
    hotkey: String,
) -> Result<(), String> {
    use tauri_plugin_global_shortcut::GlobalShortcutExt;
    let hk = hotkey.trim().to_string();
    if hk.is_empty() {
        return Err("hotkey cannot be empty".into());
    }
    let gs = app.global_shortcut();
    let mut cfg = daemon.config();
    let old = cfg.hotkey.clone();
    cfg.hotkey = Some(hk.clone());
    daemon.update_config(cfg)?;
    let _ = gs.unregister_all();
    if let Err(e) = gs.register(hk.as_str()) {
        let mut cfg = daemon.config();
        cfg.hotkey = old.clone();
        let _ = daemon.update_config(cfg);
        let fallback = old.as_deref().unwrap_or(crate::GLOBAL_SHORTCUT);
        let _ = gs.register(fallback);
        if daemon.snapshot().phase == "recording" {
            let _ = gs.register(crate::CANCEL_SHORTCUT);
        }
        return Err(format!("invalid hotkey '{hk}': {e}"));
    }
    if daemon.snapshot().phase == "recording" {
        let _ = gs.register(crate::CANCEL_SHORTCUT);
    }
    Ok(())
}
