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
    pub modes: Vec<ModeView>,
    pub history: Vec<HistoryEntry>,
    pub diagnose: Option<platform::DiagnoseReport>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ModeView {
    pub slug: String,
    pub name: String,
}

fn settings_view(daemon: &Daemon, with_diagnose: bool) -> SettingsView {
    SettingsView {
        config: daemon.config(),
        has_api_key: storage::get_api_key().is_some(),
        modes: modes::builtin_modes()
            .into_iter()
            .map(|m| ModeView {
                slug: m.slug,
                name: m.name,
            })
            .collect(),
        history: if daemon.config().history_enabled() {
            storage::load_history()
        } else {
            Vec::new()
        },
        diagnose: if with_diagnose {
            Some(platform::run_diagnose(false))
        } else {
            None
        },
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
pub fn validate_api_key(key: String) -> Result<bool, String> {
    // Lightweight check: GET /v1beta/models must return 200.
    let key = key.trim().to_string();
    if key.is_empty() {
        return Ok(false);
    }
    let url = format!(
        "{}/v1beta/models?key={key}&pageSize=1",
        crate::gemini::API_BASE
    );
    let rt = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .map_err(|e| e.to_string())?;
    rt.block_on(async move {
        let client = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(15))
            .build()
            .map_err(|e| e.to_string())?;
        let resp = client.get(&url).send().await.map_err(|e| e.to_string())?;
        Ok(resp.status().is_success())
    })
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
pub fn run_diagnostics() -> platform::DiagnoseReport {
    platform::run_diagnose(true)
}

#[tauri::command]
pub fn get_history(daemon: State<'_, Arc<Daemon>>) -> Vec<HistoryEntry> {
    if daemon.config().history_enabled() {
        storage::load_history()
    } else {
        Vec::new()
    }
}
