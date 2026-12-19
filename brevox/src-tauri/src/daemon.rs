//! Daemon orchestrator: owns config, history, the recording pipeline
//! (capture -> Gemini Live -> Stage 2 -> paste), and emits UI events.
//!
//! The pipeline runs on a dedicated thread with its own tokio runtime so
//! the Tauri main loop is never blocked. Control flows through a tokio
//! unbounded channel: Start / Stop / Cancel.

use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};
use tokio::sync::mpsc;

use crate::audio;
use crate::gemini::architect::{ArchitectClient, StructureRequest};
use crate::gemini::live::{
    batch_transcribe_with_client, failure_action, FailureAction, LiveConfig, LiveEvent, LiveSession,
};
use crate::modes;
use crate::platform::{self, input, ActiveWindow};
use crate::storage::{self, Config, HistoryEntry};

/// Frontend-facing daemon state (emitted on every transition).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DaemonSnapshot {
    pub phase: String, // idle | recording | processing | error
    pub mode: String,
    pub partial: String,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Phase {
    Idle,
    Recording,
    Processing,
    Error,
}

impl Phase {
    fn as_str(self) -> &'static str {
        match self {
            Phase::Idle => "idle",
            Phase::Recording => "recording",
            Phase::Processing => "processing",
            Phase::Error => "error",
        }
    }
}

/// Control messages to the pipeline worker.
#[derive(Debug)]
enum Command {
    Start,
    Stop,
    Cancel,
}

/// Shared daemon state handle (managed by Tauri, cloned into IPC server).
pub struct Daemon {
    inner: Mutex<Inner>,
    cmd_tx: mpsc::UnboundedSender<Command>,
    app: Mutex<Option<AppHandle>>,
    /// Model IDs confirmed by the startup validation (None until checked).
    available_models: Mutex<Option<Vec<String>>>,
    /// Shared HTTP client pooling TLS connections across Stage 1/2 calls.
    http: reqwest::Client,
}

fn lock_unpoisoned<T>(m: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

fn build_http_client() -> reqwest::Client {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
        .unwrap_or_default()
}

/// Minimum gap between consecutive toggles to suppress key-bounce double fires.
const TOGGLE_DEBOUNCE: Duration = Duration::from_millis(200);

fn should_debounce(
    last: Option<std::time::Instant>,
    now: std::time::Instant,
    window: Duration,
) -> bool {
    last.is_some_and(|prev| now.saturating_duration_since(prev) < window)
}

struct Inner {
    phase: Phase,
    connecting: bool,
    last_toggle: Option<std::time::Instant>,
    auto_exit: bool,
    mode_slug: String,
    partial: String,
    error: Option<String>,
    config: Config,
}

impl Daemon {
    /// Create the daemon: load config, spawn the pipeline worker thread.
    pub fn new() -> Arc<Self> {
        let config = storage::load_config();
        let mode_slug = config
            .active_mode
            .clone()
            .unwrap_or_else(|| modes::MODE_ARCHITECT.into());
        let (cmd_tx, cmd_rx) = mpsc::unbounded_channel::<Command>();
        let daemon = Arc::new(Self {
            inner: Mutex::new(Inner {
                phase: Phase::Idle,
                connecting: false,
                last_toggle: None,
                auto_exit: false,
                mode_slug,
                partial: String::new(),
                error: None,
                config,
            }),
            cmd_tx,
            app: Mutex::new(None),
            available_models: Mutex::new(None),
            http: build_http_client(),
        });
        let worker = Arc::clone(&daemon);
        std::thread::Builder::new()
            .name("brevox-pipeline".into())
            .spawn(move || worker.run(cmd_rx))
            .expect("failed to spawn pipeline worker");
        daemon
    }

    /// Effective model IDs for startup validation (config overrides or defaults).
    pub fn effective_models(&self) -> Vec<String> {
        let cfg = self.config();
        vec![
            cfg.live_model
                .clone()
                .unwrap_or_else(|| crate::gemini::MODEL_TRANSCRIBE_LIVE.into()),
            cfg.batch_model
                .clone()
                .unwrap_or_else(|| crate::gemini::MODEL_TRANSCRIBE_BATCH.into()),
            cfg.architect_model
                .clone()
                .unwrap_or_else(|| crate::gemini::MODEL_ARCHITECT.into()),
        ]
    }

    /// Attach the Tauri app handle (called once in setup).
    pub fn attach_app(&self, app: AppHandle) {
        *lock_unpoisoned(&self.app) = Some(app);
    }

    /// Shared HTTP client handle (reused across commands and pipeline).
    pub fn http_client(&self) -> reqwest::Client {
        self.http.clone()
    }

    /// Model list confirmed by startup validation.
    pub fn available_models(&self) -> Option<Vec<String>> {
        lock_unpoisoned(&self.available_models).clone()
    }

    /// Emit a non-fatal notice to the frontend (warnings, model status).
    pub fn emit_notice(&self, level: &str, message: &str) {
        if let Some(app) = lock_unpoisoned(&self.app).as_ref() {
            let _ = app.emit(
                "brevox://notice",
                serde_json::json!({ "level": level, "message": message }),
            );
        }
    }

    /// Startup check (spec): validate configured model IDs against
    /// GET /v1beta/models once at boot. Non-fatal — emits a notice event.
    pub fn startup_model_check(self: &Arc<Self>) {
        let Some(key) = storage::get_api_key() else {
            return;
        };
        let required = self.effective_models();
        let http = self.http.clone();
        let worker = Arc::clone(self);
        std::thread::spawn(move || {
            let rt = match tokio::runtime::Builder::new_current_thread()
                .enable_all()
                .build()
            {
                Ok(r) => r,
                Err(_) => return,
            };
            match rt.block_on(crate::gemini::architect::validate_model_ids_with_client(
                &http, &key, &required,
            )) {
                Ok(models) => {
                    *lock_unpoisoned(&worker.available_models) = Some(models.clone());
                    if let Some(app) = lock_unpoisoned(&worker.app).as_ref() {
                        let _ = app.emit(
                            "brevox://models",
                            serde_json::json!({ "available": models }),
                        );
                    }
                }
                Err(e) => {
                    worker.emit_notice("warn", &format!("model check failed: {e}"));
                }
            }
        });
    }

    fn emit_state(&self) {
        let snap = self.snapshot();
        if let Some(app) = lock_unpoisoned(&self.app).as_ref() {
            let _ = app.emit("brevox://state", &snap);
        }
    }

    fn set_phase(&self, phase: Phase, error: Option<String>) {
        {
            let mut inner = lock_unpoisoned(&self.inner);
            inner.phase = phase;
            inner.error = error;
            if phase != Phase::Recording {
                inner.partial.clear();
            }
        }
        self.emit_state();
    }

    fn set_partial(&self, text: &str) {
        {
            let mut inner = lock_unpoisoned(&self.inner);
            inner.partial = text.to_string();
        }
        self.emit_state();
    }

    /// Current snapshot for IPC --status.
    pub fn snapshot(&self) -> DaemonSnapshot {
        let inner = lock_unpoisoned(&self.inner);
        DaemonSnapshot {
            phase: inner.phase.as_str().into(),
            mode: inner.mode_slug.clone(),
            partial: inner.partial.clone(),
            error: inner.error.clone(),
        }
    }

    pub fn config(&self) -> Config {
        lock_unpoisoned(&self.inner).config.clone()
    }

    /// Toggle recording (hotkey / tray / IPC) with bounce debounce.
    pub fn toggle(&self) {
        self.toggle_at(std::time::Instant::now());
    }

    fn toggle_at(&self, now: std::time::Instant) {
        let cmd = {
            let mut inner = lock_unpoisoned(&self.inner);
            if should_debounce(inner.last_toggle, now, TOGGLE_DEBOUNCE) {
                return;
            }
            inner.last_toggle = Some(now);
            if inner.phase == Phase::Recording || inner.connecting {
                Some(Command::Stop)
            } else if inner.phase == Phase::Processing {
                None
            } else {
                inner.connecting = true;
                Some(Command::Start)
            }
        };
        if let Some(cmd) = cmd {
            let _ = self.cmd_tx.send(cmd);
        }
    }

    /// Start recording immediately only when idle/error and not already connecting.
    pub fn start_if_idle(&self) {
        let should_start = {
            let mut inner = lock_unpoisoned(&self.inner);
            if inner.phase == Phase::Recording
                || inner.phase == Phase::Processing
                || inner.connecting
            {
                false
            } else {
                inner.connecting = true;
                inner.last_toggle = Some(std::time::Instant::now());
                true
            }
        };
        if should_start {
            let _ = self.cmd_tx.send(Command::Start);
        }
    }

    /// Enable or disable automatic daemon exit after a successful session paste.
    pub fn set_auto_exit(&self, enabled: bool) {
        lock_unpoisoned(&self.inner).auto_exit = enabled;
    }

    fn auto_exit_enabled(&self) -> bool {
        lock_unpoisoned(&self.inner).auto_exit
    }

    fn set_connecting(&self, connecting: bool) {
        lock_unpoisoned(&self.inner).connecting = connecting;
    }

    pub fn stop(&self) {
        let _ = self.cmd_tx.send(Command::Stop);
    }

    pub fn cancel(&self) {
        let _ = self.cmd_tx.send(Command::Cancel);
    }

    /// Switch active mode (built-ins + user custom modes).
    pub fn set_mode(&self, slug: &str) -> Result<(), String> {
        let customs = self.config().custom_modes;
        if modes::resolve_mode(slug, &customs).is_none() {
            return Err(format!("unknown mode '{slug}'"));
        }
        {
            let mut inner = lock_unpoisoned(&self.inner);
            inner.mode_slug = slug.to_string();
            inner.config.active_mode = Some(slug.to_string());
        }
        let _ = storage::save_config(&self.config());
        self.emit_state();
        Ok(())
    }

    /// Persist a new config (settings window).
    pub fn update_config(&self, cfg: Config) -> Result<(), String> {
        storage::save_config(&cfg)?;
        {
            let mut inner = lock_unpoisoned(&self.inner);
            inner.config = cfg;
        }
        self.emit_state();
        Ok(())
    }

    // ---------- pipeline worker ----------

    fn run(self: Arc<Self>, cmd_rx: mpsc::UnboundedReceiver<Command>) {
        let rt = match tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
        {
            Ok(rt) => rt,
            Err(e) => {
                tracing::error!("pipeline runtime init failed: {e}");
                return;
            }
        };
        rt.block_on(self.pipeline_loop(cmd_rx));
    }

    /// Idle loop: wait for Start, run one session, repeat.
    async fn pipeline_loop(self: Arc<Self>, mut cmd_rx: mpsc::UnboundedReceiver<Command>) {
        loop {
            match cmd_rx.recv().await {
                Some(Command::Start) => self.run_session(&mut cmd_rx).await,
                Some(Command::Stop) | Some(Command::Cancel) => {} // nothing recording
                None => break,                                    // daemon dropped
            }
        }
    }

    /// One dictation session: capture -> live transcribe -> finalize.
    /// Stop ends capture gracefully; Cancel aborts with no output.
    async fn run_session(self: &Arc<Self>, cmd_rx: &mut mpsc::UnboundedReceiver<Command>) {
        // 1. API key gate — missing key surfaces a fix-it, never a crash.
        let api_key = match storage::get_api_key() {
            Some(k) => k,
            None => {
                self.set_connecting(false);
                self.set_phase(
                    Phase::Error,
                    Some("no Gemini API key — open Settings or run the setup wizard".into()),
                );
                return;
            }
        };

        // 2. Start mic capture and show Recording immediately so first-click
        // feedback is instant while TLS/WS connects in parallel.
        let device = None; // default input; device picker lands in settings
        let capture = match audio::start_capture(device) {
            Ok(c) => c,
            Err(e) => {
                self.set_connecting(false);
                self.set_phase(Phase::Error, Some(format!("microphone: {e}")));
                return;
            }
        };
        self.set_connecting(false);
        self.set_phase(Phase::Recording, None);

        // 3. Connect Live WS while mic buffers early words; respond to Stop/Cancel immediately.
        let cfg = self.live_config(&api_key);
        let connect_fut = connect_live_with_retry(cfg.clone());
        tokio::pin!(connect_fut);
        let session = loop {
            tokio::select! {
                res = &mut connect_fut => {
                    match res {
                        Ok(s) => break s,
                        Err(e) => {
                            self.finish_early_stop(capture, Some(format!("Gemini Live: {e}")))
                                .await;
                            return;
                        }
                    }
                }
                cmd = cmd_rx.recv() => {
                    match cmd {
                        Some(Command::Cancel) | None => {
                            drop(capture);
                            self.set_phase(Phase::Idle, None);
                            return;
                        }
                        Some(Command::Stop) => {
                            self.finish_early_stop(capture, None).await;
                            return;
                        }
                        Some(Command::Start) => {}
                    }
                }
            }
        };

        let parts = audio::split_capture(capture);
        let result = self.session_loop(session, cfg, parts, cmd_rx).await;
        self.apply_session_outcome(result).await;
    }

    async fn finish_early_stop(
        &self,
        capture: audio::CaptureHandle,
        connect_error: Option<String>,
    ) {
        let parts = audio::split_capture(capture);
        drop(parts.stream);
        let pcm = parts.ring.lock().map(|r| r.snapshot()).unwrap_or_default();
        if audio::has_speech_energy(&pcm) {
            let outcome = self.batch_fallback(&parts.ring).await;
            self.apply_session_outcome(outcome).await;
        } else if let Some(err) = connect_error {
            self.set_phase(Phase::Error, Some(err));
        } else {
            self.set_phase(Phase::Idle, None);
        }
    }

    async fn apply_session_outcome(&self, result: SessionOutcome) {
        let should_exit = matches!(
            result,
            SessionOutcome::Finalized(_) | SessionOutcome::Cancelled
        );
        let outcome = match result {
            SessionOutcome::Finalized(transcript) => self.finish_pipeline(transcript).await,
            SessionOutcome::Cancelled => Ok(()),
            SessionOutcome::Failed(msg) => Err(msg),
        };
        match outcome {
            Ok(()) => {
                self.set_phase(Phase::Idle, None);
                if should_exit && self.auto_exit_enabled() {
                    if let Some(app) = lock_unpoisoned(&self.app).as_ref() {
                        app.exit(0);
                    }
                }
            }
            Err(e) => self.set_phase(Phase::Error, Some(e)),
        }
    }

    fn live_config(&self, api_key: &str) -> LiveConfig {
        let cfg = self.config();
        LiveConfig {
            api_key: api_key.to_string(),
            custom_vocabulary: cfg.custom_vocabulary.clone(),
            smart: true,
            hybrid_vad: true,
            session_label: None,
            model: cfg.live_model.clone(),
            language_codes: cfg.language_codes.clone(),
        }
    }

    /// Pump audio chunks + poll transcript events until Stop/Cancel.
    /// Enforces 9-minute rollover and the WS retry-once -> batch fallback chain.
    async fn session_loop(
        self: &Arc<Self>,
        mut session: LiveSession,
        cfg: LiveConfig,
        parts: audio::CaptureParts,
        cmd_rx: &mut mpsc::UnboundedReceiver<Command>,
    ) -> SessionOutcome {
        let audio::CaptureParts {
            chunks_rx,
            ring,
            stream,
        } = parts;
        // Bridge std-mpsc audio chunks into the async loop.
        let (chunk_tx, mut chunk_rx) = mpsc::unbounded_channel::<Vec<u8>>();
        std::thread::spawn(move || {
            while let Ok(chunk) = chunks_rx.recv() {
                if chunk_tx.send(chunk).is_err() {
                    break;
                }
            }
        });

        let mut prior_transcript = String::new();
        let mut ws_failures: u32 = 0;

        loop {
            tokio::select! {
                cmd = cmd_rx.recv() => {
                    match cmd {
                        Some(Command::Stop) => break,
                        Some(Command::Cancel) => {
                            drop(stream);
                            session.close().await;
                            return SessionOutcome::Cancelled;
                        }
                        Some(Command::Start) | None => {}
                    }
                }
                chunk = chunk_rx.recv() => {
                    match chunk {
                        Some(c) => {
                            if session.send_audio(&c).await.is_err() {
                                ws_failures += 1;
                                if failure_action(ws_failures, false) != FailureAction::RetryWs
                                    || replace_ws_session(&mut session, &cfg, &mut prior_transcript, false).await.is_err()
                                {
                                    return self.batch_fallback(&ring).await;
                                }
                            }
                        }
                        None => break, // capture ended unexpectedly
                    }
                }
                _ = tokio::time::sleep(Duration::from_secs(1)), if session.needs_rollover() => {
                    if replace_ws_session(&mut session, &cfg, &mut prior_transcript, true).await.is_err() {
                        return self.batch_fallback(&ring).await;
                    }
                    ws_failures = 0;
                }
                ev = session.next_event() => {
                    match ev {
                        Ok(LiveEvent::Partial(t)) => {
                            let combined = join_transcript_parts(&prior_transcript, &t);
                            self.set_partial(&combined);
                        }
                        Ok(LiveEvent::Final(_)) => {
                            let combined = join_transcript_parts(&prior_transcript, &session.transcript());
                            self.set_partial(&combined);
                        }
                        Ok(LiveEvent::Drained) | Ok(LiveEvent::Warning(_)) => {}
                        Err(_) => {
                            ws_failures += 1;
                            if failure_action(ws_failures, false) != FailureAction::RetryWs
                                || replace_ws_session(&mut session, &cfg, &mut prior_transcript, false).await.is_err()
                            {
                                return self.batch_fallback(&ring).await;
                            }
                        }
                    }
                    if session.needs_rollover() {
                        if replace_ws_session(&mut session, &cfg, &mut prior_transcript, true).await.is_err() {
                            return self.batch_fallback(&ring).await;
                        }
                        ws_failures = 0;
                    }
                }
            }
        }
        // Stop mic immediately, flush bridge-thread chunks, then drain.
        drop(stream);
        while let Ok(Some(c)) =
            tokio::time::timeout(Duration::from_millis(40), chunk_rx.recv()).await
        {
            if session.send_audio(&c).await.is_err() {
                break;
            }
        }
        // Hybrid VAD: signal stream end, drain for final transcript.
        let _ = session.send_stream_end().await;
        let _ = session.drain().await;
        let transcript = join_transcript_parts(&prior_transcript, &session.transcript());
        session.close().await;
        if transcript.trim().is_empty() {
            let pcm = ring.lock().map(|r| r.snapshot()).unwrap_or_default();
            let peak = audio::pcm_peak(&pcm);
            tracing::warn!(
                "live transcript empty (ring_bytes={}, peak={peak})",
                pcm.len()
            );
            if audio::has_speech_energy(&pcm) {
                return self.batch_fallback(&ring).await;
            }
            return SessionOutcome::Failed(
                "no speech detected (mic silent — check default input / Bluetooth headset profile)"
                    .into(),
            );
        }
        SessionOutcome::Finalized(transcript)
    }

    /// Batch fallback: drain the RAM ring buffer -> gemini-3.5-transcribe
    /// -> transcript. Audio never touches disk.
    async fn batch_fallback(
        &self,
        ring: &std::sync::Arc<Mutex<audio::AudioRingBuffer>>,
    ) -> SessionOutcome {
        let pcm = ring.lock().map(|mut r| r.drain()).unwrap_or_default();
        if pcm.len() < audio::CHUNK_BYTES {
            return SessionOutcome::Failed("audio buffer empty for batch fallback".into());
        }
        let api_key = match storage::get_api_key() {
            Some(k) => k,
            None => return SessionOutcome::Failed("API key unavailable for batch fallback".into()),
        };
        let model = self.config().batch_model.clone();
        match batch_transcribe_with_client(
            &self.http,
            crate::gemini::API_BASE,
            &api_key,
            &pcm,
            model.as_deref(),
        )
        .await
        {
            Ok(text) if !text.trim().is_empty() => SessionOutcome::Finalized(text),
            Ok(_) => SessionOutcome::Failed("batch fallback returned empty transcript".into()),
            Err(e) => SessionOutcome::Failed(format!("batch fallback failed: {e}")),
        }
    }

    /// Stage 2 (mode-dependent) -> paste -> history.
    async fn finish_pipeline(&self, transcript: String) -> Result<(), String> {
        self.set_phase(Phase::Processing, None);
        // Hard rule: credential-shaped strings are masked BEFORE Stage 2
        // and again before paste/history — dictated secrets never leave
        // the machine in cleartext.
        let transcript = scrub_secrets(&transcript);
        let (mode_slug, cfg) = {
            let inner = lock_unpoisoned(&self.inner);
            (inner.mode_slug.clone(), inner.config.clone())
        };
        let mode = modes::resolve_mode(&mode_slug, &cfg.custom_modes)
            .ok_or_else(|| format!("unknown mode '{mode_slug}'"))?;

        let prompt = if mode.uses_stage2 {
            let api_key = storage::get_api_key().ok_or("API key removed mid-session")?;
            let model = cfg
                .architect_model
                .clone()
                .unwrap_or_else(|| crate::gemini::MODEL_ARCHITECT.into());
            let already_validated = self
                .available_models()
                .is_some_and(|m| m.iter().any(|id| id == &model));
            let mut client = if already_validated {
                ArchitectClient::with_client(self.http.clone(), api_key, model)
            } else {
                ArchitectClient::connect_with_client(self.http.clone(), api_key, model)
                    .await
                    .map_err(|e| e.to_string())?
            };
            let win = platform::active_window(&terminal_overrides(&cfg));
            let original = transcript.clone();
            let req = StructureRequest {
                transcript,
                mode,
                app_name: win.as_ref().map(|w| w.app_name.clone()),
                window_title: if cfg.include_window_title() {
                    win.and_then(|w| w.title)
                } else {
                    None
                },
            };
            let structured = client
                .structure(&req)
                .await
                .map_err(|e| e.to_string())?
                .prompt;
            append_original_transcript(&structured, &original)
        } else {
            // Clean Dictation: SMART transcript is final.
            transcript
        };

        let prompt = scrub_secrets(&prompt);
        if prompt.trim().is_empty() {
            return Err("empty result".into());
        }

        if cfg.auto_paste() {
            let win = platform::active_window(&terminal_overrides(&cfg)).unwrap_or_else(|| {
                ActiveWindow {
                    app_name: "unknown".into(),
                    title: None,
                    is_terminal: false,
                }
            });
            let backend = input::select_backend();
            let shortcut = input::decide_paste_shortcut(
                &win,
                &terminal_overrides(&cfg),
                cfg!(target_os = "macos"),
            );
            platform::paste_text(&prompt, shortcut, backend, cfg.clipboard_restore())
                .map_err(|e| e.to_string())?;
        }

        if cfg.history_enabled() {
            storage::push_history(HistoryEntry {
                timestamp: chrono_free_timestamp(),
                mode: mode_slug,
                text: prompt.clone(),
            });
        }
        Ok(())
    }
}

async fn connect_live_with_retry(cfg: LiveConfig) -> Result<LiveSession, String> {
    match LiveSession::connect(cfg.clone()).await {
        Ok(s) => Ok(s),
        Err(_) => LiveSession::connect(cfg).await.map_err(|e| e.to_string()),
    }
}

async fn replace_ws_session(
    session: &mut LiveSession,
    cfg: &LiveConfig,
    prior_transcript: &mut String,
    drain_before_close: bool,
) -> Result<(), ()> {
    if drain_before_close {
        let _ = session.send_stream_end().await;
        let _ = session.drain().await;
    }
    *prior_transcript = join_transcript_parts(prior_transcript, &session.transcript());
    match LiveSession::connect(cfg.clone()).await {
        Ok(next) => {
            let old = std::mem::replace(session, next);
            old.close().await;
            Ok(())
        }
        Err(_) => Err(()),
    }
}

fn join_transcript_parts(prefix: &str, suffix: &str) -> String {
    match (prefix.trim(), suffix.trim()) {
        ("", s) => s.to_string(),
        (p, "") => p.to_string(),
        (p, s) => format!("{p} {s}"),
    }
}

/// Append the scrubbed original recognized transcript below a Stage 2 prompt,
/// omitting it when empty or unchanged (e.g. greetings/fragments).
fn append_original_transcript(structured: &str, original: &str) -> String {
    let s = structured.trim();
    let o = original.trim();
    if o.is_empty() || s.eq_ignore_ascii_case(o) {
        return s.to_string();
    }
    if s.is_empty() {
        return o.to_string();
    }
    format!("{s}\n\nOriginal transcript:\n{o}")
}

enum SessionOutcome {
    Finalized(String),
    Cancelled,
    Failed(String),
}

// ---------- secrets scrubber (AGENTS hard rule 6) ----------

/// Mask credential-shaped strings in dictated text. Token-wise scan that
/// preserves all whitespace; PEM blocks are masked span-wise first.
pub fn scrub_secrets(text: &str) -> String {
    let text = mask_pem_blocks(text);
    let mut out = String::with_capacity(text.len());
    let mut start = 0usize;
    let mut mask_next = false;
    for (i, c) in text.char_indices() {
        if c.is_whitespace() {
            if start < i {
                let tok = &text[start..i];
                if mask_next {
                    out.push_str("[REDACTED]");
                    mask_next = false;
                } else {
                    push_token(&mut out, tok);
                    // "api_key:" / "password:" labels mask the NEXT token.
                    if is_sensitive_label(tok) {
                        mask_next = true;
                    }
                }
            }
            out.push(c);
            start = i + c.len_utf8();
        }
    }
    if start < text.len() {
        let tok = &text[start..];
        if mask_next {
            out.push_str("[REDACTED]");
        } else {
            push_token(&mut out, tok);
        }
    }
    out
}

/// Is this token a sensitive-field label ending in ':' or '=', or an HTTP auth scheme?
/// Matches explicit field names only — bare "key"/"monkey" won't trip it.
fn is_sensitive_label(tok: &str) -> bool {
    let lower = tok.to_lowercase();
    if lower == "bearer" || lower == "basic" {
        return true;
    }
    if !(tok.ends_with(':') || tok.ends_with('=')) {
        return false;
    }
    let t = lower.trim_end_matches([':', '=']);
    const LABELS: &[&str] = &[
        "api_key",
        "apikey",
        "secret",
        "password",
        "passwd",
        "token",
        "access_key",
        "private_key",
        "credential",
        "session_key",
    ];
    LABELS.iter().any(|l| t.contains(l))
}

fn push_token(out: &mut String, tok: &str) {
    if is_secret_token(tok) {
        out.push_str("[REDACTED]");
    } else {
        out.push_str(tok);
    }
}

/// Replace `-----BEGIN ... PRIVATE KEY----- ... -----END ...-----` spans.
fn mask_pem_blocks(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(b) = rest.find("-----BEGIN") {
        out.push_str(&rest[..b]);
        if let Some(e) = rest[b..].find("-----END") {
            // END marker is `-----END <type> PRIVATE KEY-----`; find the
            // closing dashes AFTER the "END" prefix.
            let close = rest[b + e + 5..]
                .find("-----")
                .map(|i| b + e + 5 + i + 5)
                .unwrap_or(rest.len());
            out.push_str("[REDACTED-PRIVATE-KEY]");
            rest = &rest[close..];
        } else {
            out.push_str("[REDACTED]");
            rest = "";
            break;
        }
    }
    out.push_str(rest);
    out
}

fn is_secret_token(tok: &str) -> bool {
    let t = tok.trim_matches(|c: char| {
        matches!(
            c,
            '"' | '\'' | '(' | ')' | '[' | ']' | '{' | '}' | ',' | ';' | ':'
        )
    });
    if t.len() < 12 {
        return false;
    }
    const PREFIXES: &[&str] = &[
        "sk-",
        "ghp_",
        "gho_",
        "ghu_",
        "ghs_",
        "ghr_",
        "github_pat_",
        "glpat-",
        "xoxb-",
        "xoxp-",
        "xoxa-",
        "xoxr-",
        "xoxs-",
        "AKIA",
        "AIza",
        "ya29.",
        "hf_",
    ];
    if PREFIXES.iter().any(|p| t.starts_with(p)) {
        return true;
    }
    // JWT shape: header.payload.signature starting with eyJ.
    if t.starts_with("eyJ") && t.len() >= 24 && t.split('.').count() == 3 {
        return true;
    }
    // key=value / key:value shapes embedded in a token.
    for sep in ['=', ':'] {
        if let Some((k, v)) = t.split_once(sep) {
            let kl = k.to_lowercase();
            let vlen = v.trim_matches(['"', '\'']).trim().len();
            let strict_label = [
                "api_key",
                "apikey",
                "password",
                "passwd",
                "secret",
                "token",
                "credential",
            ]
            .iter()
            .any(|w| kl.contains(w));
            let broad_label = ["key", "auth"].iter().any(|w| kl.contains(w));
            if (strict_label && vlen >= 6) || (broad_label && vlen >= 12) {
                return true;
            }
        }
    }
    false
}

fn terminal_overrides(cfg: &Config) -> Vec<String> {
    // per_app_overrides maps app -> paste-behavior hint; treat value "terminal"
    // (or any non-"default") as forcing terminal paste.
    cfg.per_app_overrides
        .iter()
        .filter(|(_, v)| v.as_str() != "default")
        .map(|(k, _)| k.clone())
        .collect()
}

/// RFC-3339-ish UTC timestamp without pulling chrono (keeps deps lean).
fn chrono_free_timestamp() -> String {
    // seconds since epoch -> ISO-8601 via civil-from-days algorithm
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let days = secs / 86_400;
    let rem = secs % 86_400;
    let (h, m, s) = (rem / 3600, (rem % 3600) / 60, rem % 60);
    // civil calendar from days (Howard Hinnant's algorithm)
    let z = days as i64 + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let mo = if mp < 10 { mp + 3 } else { mp - 9 };
    let yr = if mo <= 2 { y + 1 } else { y };
    format!("{yr:04}-{mo:02}-{d:02}T{h:02}:{m:02}:{s:02}Z")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn snapshot_shape_serializes() {
        let snap = DaemonSnapshot {
            phase: "idle".into(),
            mode: "architect".into(),
            partial: String::new(),
            error: None,
        };
        let v = serde_json::to_value(&snap).unwrap();
        assert_eq!(v["phase"], "idle");
        assert_eq!(v["mode"], "architect");
    }

    #[test]
    fn timestamp_is_iso8601_utc() {
        let ts = chrono_free_timestamp();
        assert!(ts.ends_with('Z'));
        assert_eq!(ts.len(), 20);
        assert!(ts.contains('T'));
    }

    #[test]
    fn phase_strings_cover_lifecycle() {
        assert_eq!(Phase::Idle.as_str(), "idle");
        assert_eq!(Phase::Recording.as_str(), "recording");
        assert_eq!(Phase::Processing.as_str(), "processing");
        assert_eq!(Phase::Error.as_str(), "error");
    }

    // --- secrets scrubber ---

    #[test]
    fn scrub_masks_gemini_style_key() {
        let key = "AIzaSyDUMMYKEY1234567890abcdefghijklmnop";
        let out = scrub_secrets(&format!("use key {key} here"));
        assert!(!out.contains(key));
        assert!(out.contains("[REDACTED]"));
    }

    #[test]
    fn scrub_preserves_normal_text_and_newlines() {
        let text = "refactor the auth module\nadd retry loop\nrun tests";
        assert_eq!(scrub_secrets(text), text);
    }

    #[test]
    fn scrub_masks_key_value_shapes() {
        let out = scrub_secrets("set api_key=supersecretvalue12345 now");
        assert!(!out.contains("supersecretvalue12345"));
        let out2 = scrub_secrets("token: abcdef1234567890xyz");
        assert!(out2.contains("[REDACTED]"));
    }

    #[test]
    fn scrub_masks_pem_block_span() {
        let pem = "before\n-----BEGIN RSA PRIVATE KEY-----\nMIIabc123\n-----END RSA PRIVATE KEY-----\nafter";
        let out = scrub_secrets(pem);
        assert!(!out.contains("MIIabc123"));
        assert!(out.contains("[REDACTED-PRIVATE-KEY]"));
        assert!(out.starts_with("before"));
        assert!(out.ends_with("after"));
    }

    #[test]
    fn scrub_ignores_short_or_normal_tokens() {
        assert_eq!(scrub_secrets("sk-short ok"), "sk-short ok");
        assert_eq!(
            scrub_secrets("use reqwest and tokio"),
            "use reqwest and tokio"
        );
        // "author:"/"key:" prose labels must not mask following words.
        assert_eq!(
            scrub_secrets("author: Jane key: is fine"),
            "author: Jane key: is fine"
        );
    }

    #[test]
    fn scrub_masks_jwt_bearer_hf_and_short_password() {
        let jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signaturepart";
        assert!(!scrub_secrets(&format!("auth {jwt}")).contains(jwt));
        assert!(scrub_secrets("Authorization: Bearer abc123secret").contains("Bearer [REDACTED]"));
        assert!(!scrub_secrets("use hf_abcdef1234567890").contains("hf_abcdef1234567890"));
        assert!(!scrub_secrets("password=abc12345").contains("abc12345"));
    }

    #[test]
    fn join_transcript_parts_handles_empty_and_nonempty() {
        assert_eq!(join_transcript_parts("", "hello"), "hello");
        assert_eq!(join_transcript_parts("hello", ""), "hello");
        assert_eq!(join_transcript_parts("hello", "world"), "hello world");
        assert_eq!(join_transcript_parts("  ", "  "), "");
    }

    #[test]
    fn append_original_transcript_includes_exact_text_and_skips_duplicates() {
        let got = append_original_transcript(
            "Task: Fix auth bug in `login.rs`.",
            "fix the auth bug in login.rs please",
        );
        assert_eq!(
            got,
            "Task: Fix auth bug in `login.rs`.\n\n\
             Original transcript:\nfix the auth bug in login.rs please"
        );
        assert_eq!(append_original_transcript("Hello", "hello"), "Hello");
        assert_eq!(append_original_transcript("Task: X", "   "), "Task: X");
        assert_eq!(append_original_transcript("   ", "raw text"), "raw text");
        assert_eq!(
            append_original_transcript("Use [REDACTED].", "set key [REDACTED]"),
            "Use [REDACTED].\n\nOriginal transcript:\nset key [REDACTED]"
        );
    }

    #[test]
    fn toggle_while_connecting_sends_stop_not_duplicate_start() {
        let (cmd_tx, mut cmd_rx) = mpsc::unbounded_channel::<Command>();
        let d = Daemon {
            inner: Mutex::new(Inner {
                phase: Phase::Idle,
                connecting: false,
                last_toggle: None,
                auto_exit: false,
                mode_slug: modes::MODE_ARCHITECT.into(),
                partial: String::new(),
                error: None,
                config: Config::default(),
            }),
            cmd_tx,
            app: Mutex::new(None),
            available_models: Mutex::new(None),
            http: build_http_client(),
        };
        let t0 = std::time::Instant::now();
        d.toggle_at(t0);
        assert!(matches!(cmd_rx.try_recv(), Ok(Command::Start)));
        // Rapid repeat within debounce window is ignored.
        d.toggle_at(t0 + Duration::from_millis(50));
        assert!(cmd_rx.try_recv().is_err());
        // Second deliberate toggle before Phase::Recording arrives must stop, not start again.
        d.toggle_at(t0 + Duration::from_millis(250));
        assert!(matches!(cmd_rx.try_recv(), Ok(Command::Stop)));
        // Toggle during Processing is a no-op.
        d.inner.lock().unwrap().connecting = false;
        d.inner.lock().unwrap().phase = Phase::Processing;
        d.toggle_at(t0 + Duration::from_millis(500));
        assert!(cmd_rx.try_recv().is_err());
    }

    #[test]
    fn start_if_idle_only_fires_when_idle_or_error() {
        let (cmd_tx, mut cmd_rx) = mpsc::unbounded_channel::<Command>();
        let d = Daemon {
            inner: Mutex::new(Inner {
                phase: Phase::Idle,
                connecting: false,
                last_toggle: None,
                auto_exit: false,
                mode_slug: modes::MODE_ARCHITECT.into(),
                partial: String::new(),
                error: None,
                config: Config::default(),
            }),
            cmd_tx,
            app: Mutex::new(None),
            available_models: Mutex::new(None),
            http: build_http_client(),
        };
        d.start_if_idle();
        assert!(matches!(cmd_rx.try_recv(), Ok(Command::Start)));
        // Second call while connecting is ignored.
        d.start_if_idle();
        assert!(cmd_rx.try_recv().is_err());
        // Active recording / processing phases ignore start_if_idle.
        d.inner.lock().unwrap().connecting = false;
        d.inner.lock().unwrap().phase = Phase::Recording;
        d.start_if_idle();
        assert!(cmd_rx.try_recv().is_err());
        d.inner.lock().unwrap().phase = Phase::Processing;
        d.start_if_idle();
        assert!(cmd_rx.try_recv().is_err());
        // Error phase allows retry.
        d.inner.lock().unwrap().phase = Phase::Error;
        d.start_if_idle();
        assert!(matches!(cmd_rx.try_recv(), Ok(Command::Start)));
    }
}
