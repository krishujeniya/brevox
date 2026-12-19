//! Stage 1: gemini-3.5-transcribe-live WebSocket client.
//!
//! Streams 16 kHz mono s16le PCM in ~100 ms chunks (audio/pcm;rate=16000).
//! SMART mode removes disfluencies server-side. The documented quirk:
//! `input_transcription.text` is CUMULATIVE per turn — the client replaces,
//! never appends. Sessions roll over at 9 min under the 10-min cap.
//! Reliability chain: WS error -> retry once -> batch gemini-3.5-transcribe
//! with the buffered RAM audio.

use std::time::{Duration, Instant};

use futures_util::{SinkExt, StreamExt};
use serde::Deserialize;
use tokio_tungstenite::tungstenite::Message;

use crate::audio::DRAIN_WINDOW_MS;
use crate::gemini::{API_BASE, LIVE_SESSION_ROLLOVER_SECS, MODEL_TRANSCRIBE_LIVE};

/// Streaming event delivered to the UI / orchestrator.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum LiveEvent {
    /// Partial transcript (cumulative for the current turn).
    Partial(String),
    /// Final transcript for a completed turn.
    Final(String),
    /// Server acknowledged stream end; drain window may begin.
    Drained,
    /// Non-fatal warning (e.g. vocabulary truncated).
    Warning(String),
}

/// Configuration for a live transcription session.
#[derive(Debug, Clone)]
pub struct LiveConfig {
    pub api_key: String,
    pub custom_vocabulary: Vec<String>,
    /// SMART mode: filler removal, self-correction, punctuation, ITN.
    pub smart: bool,
    /// Hybrid VAD: client sends audio_stream_end; server VAD is fallback.
    pub hybrid_vad: bool,
    /// Optional display name tag (never leaves the machine).
    pub session_label: Option<String>,
    /// Model override (defaults to MODEL_TRANSCRIBE_LIVE).
    pub model: Option<String>,
    /// Optional BCP-47 language hints (empty = automatic detection).
    pub language_codes: Vec<String>,
}

impl Default for LiveConfig {
    fn default() -> Self {
        Self {
            api_key: String::new(),
            custom_vocabulary: Vec::new(),
            smart: true,
            hybrid_vad: true,
            session_label: None,
            model: None,
            language_codes: Vec::new(),
        }
    }
}

// ---------- Wire protocol (pure, unit-tested) ----------

/// Build the BidiGenerateContent setup message.
pub fn build_setup_message(cfg: &LiveConfig) -> serde_json::Value {
    let model = cfg.model.as_deref().unwrap_or(MODEL_TRANSCRIBE_LIVE);
    let model = model.strip_prefix("models/").unwrap_or(model);
    let mut transcription = serde_json::json!({
        "mode": if cfg.smart { "smart" } else { "verbatim" },
    });
    // Docs recommend ~100 prioritized terms; API accepts up to 1,000.
    let vocab: Vec<&str> = cfg
        .custom_vocabulary
        .iter()
        .take(1000)
        .map(String::as_str)
        .collect();
    if !vocab.is_empty() {
        transcription["customVocabulary"] = serde_json::json!(vocab);
    }
    if !cfg.language_codes.is_empty() {
        transcription["languageCodes"] = serde_json::json!(cfg.language_codes);
    }
    serde_json::json!({
        "setup": {
            "model": format!("models/{model}"),
            "generationConfig": {
                "responseModalities": ["TEXT"],
            },
            "inputAudioTranscription": transcription,
            "realtimeInputConfig": {
                "activityHandling": if cfg.hybrid_vad { "START_OF_ACTIVITY_INTERRUPTS" } else { "NO_INTERRUPTION" },
                // Hybrid VAD keeps server-side detection enabled with generous
                // prefix padding and pause tolerance so words aren't clipped.
                "automaticActivityDetection": {
                    "disabled": false,
                    "startOfSpeechSensitivity": "START_SENSITIVITY_HIGH",
                    "endOfSpeechSensitivity": "END_SENSITIVITY_LOW",
                    "prefixPaddingMs": 120,
                    "silenceDurationMs": 750,
                },
            },
        }
    })
}

/// Build a realtime audio chunk message (base64 PCM).
pub fn build_audio_message(pcm: &[u8]) -> serde_json::Value {
    use base64::Engine;
    serde_json::json!({
        "realtimeInput": {
            "audio": {
                "data": base64::engine::general_purpose::STANDARD.encode(pcm),
                "mimeType": "audio/pcm;rate=16000",
            }
        }
    })
}

/// Build the client stream-end signal (hybrid VAD).
pub fn build_stream_end_message() -> serde_json::Value {
    serde_json::json!({ "realtimeInput": { "audioStreamEnd": true } })
}

#[derive(Debug, Deserialize)]
struct ServerMessage {
    #[serde(rename = "serverContent", default)]
    server_content: Option<ServerContent>,
    #[serde(rename = "setupComplete", default)]
    setup_complete: Option<serde_json::Value>,
    #[serde(default)]
    error: Option<ServerError>,
}

#[derive(Debug, Deserialize, Default)]
struct ServerContent {
    #[serde(rename = "inputTranscription", default)]
    input_transcription: Option<Transcription>,
    #[serde(rename = "interimInputTranscription", default)]
    interim_input_transcription: Option<Transcription>,
    #[serde(rename = "outputTranscription", default)]
    output_transcription: Option<Transcription>,
    #[serde(rename = "turnComplete", default)]
    turn_complete: bool,
    #[serde(rename = "generationComplete", default)]
    generation_complete: bool,
    #[serde(default)]
    interrupted: bool,
}

#[derive(Debug, Deserialize)]
struct Transcription {
    text: String,
}

#[derive(Debug, Deserialize)]
struct ServerError {
    #[serde(default)]
    message: String,
}

/// Result of parsing one server frame.
#[derive(Debug, PartialEq, Eq)]
pub enum ParsedFrame {
    SetupComplete,
    Transcript {
        cumulative: String,
        turn_complete: bool,
        interrupted: bool,
    },
    Ignored,
    Error(String),
}

/// Parse one JSON text frame from the Live API.
pub fn parse_server_frame(text: &str) -> ParsedFrame {
    let msg: ServerMessage = match serde_json::from_str(text) {
        Ok(m) => m,
        Err(_) => return ParsedFrame::Ignored,
    };
    if let Some(e) = msg.error {
        return ParsedFrame::Error(e.message);
    }
    if msg.setup_complete.is_some() {
        return ParsedFrame::SetupComplete;
    }
    if let Some(sc) = msg.server_content {
        // Prefer finalized inputTranscription, then speculative
        // interimInputTranscription, then outputTranscription.
        let tr = sc
            .input_transcription
            .or(sc.interim_input_transcription)
            .or(sc.output_transcription)
            .map(|t| t.text)
            .unwrap_or_default();
        let done = sc.turn_complete || sc.generation_complete;
        if tr.is_empty() && !done && !sc.interrupted {
            return ParsedFrame::Ignored;
        }
        return ParsedFrame::Transcript {
            cumulative: tr,
            turn_complete: done,
            interrupted: sc.interrupted,
        };
    }
    ParsedFrame::Ignored
}

/// Tracks the cumulative-transcript quirk: each frame's text REPLACES the
/// current turn text; turnComplete finalizes it.
#[derive(Debug, Default)]
pub struct TranscriptTracker {
    current: String,
    finalized: Vec<String>,
}

impl TranscriptTracker {
    pub fn new() -> Self {
        Self::default()
    }

    /// Apply a parsed transcript frame. Returns the event to emit.
    pub fn apply(
        &mut self,
        cumulative: &str,
        turn_complete: bool,
        interrupted: bool,
    ) -> Option<LiveEvent> {
        if interrupted {
            // Interrupted turn: keep what was said, mark final.
            let done = std::mem::take(&mut self.current);
            if !done.is_empty() {
                self.finalized.push(done.clone());
                return Some(LiveEvent::Final(done));
            }
            return Some(LiveEvent::Partial(String::new()));
        }
        // Cumulative replace — never append, and never erase buffered text
        // when turnComplete / generationComplete arrives in a separate frame.
        if !cumulative.is_empty() {
            self.current = cumulative.to_string();
        }
        if turn_complete {
            let done = std::mem::take(&mut self.current);
            if !done.is_empty() {
                self.finalized.push(done.clone());
                return Some(LiveEvent::Final(done));
            }
            return Some(LiveEvent::Drained);
        }
        Some(LiveEvent::Partial(cumulative.to_string()))
    }

    /// All finalized turn texts joined (multi-turn session).
    pub fn transcript(&self) -> String {
        let mut parts = self.finalized.clone();
        if !self.current.is_empty() {
            parts.push(self.current.clone());
        }
        parts.join(" ")
    }

    /// Seconds of audio streamed (for rollover decisions).
    pub fn reset(&mut self) {
        self.current.clear();
        self.finalized.clear();
    }
}

/// Session rollover state: auto-rollover at 9 min under the 10-min cap.
#[derive(Debug)]
pub struct SessionTimer {
    started: Instant,
    rollover_after: Duration,
}

impl SessionTimer {
    pub fn new() -> Self {
        Self {
            started: Instant::now(),
            rollover_after: Duration::from_secs(LIVE_SESSION_ROLLOVER_SECS),
        }
    }

    #[cfg(test)]
    fn with_rollover_after(d: Duration) -> Self {
        Self {
            started: Instant::now(),
            rollover_after: d,
        }
    }

    pub fn elapsed(&self) -> Duration {
        self.started.elapsed()
    }

    /// True when the session should roll over to a fresh WS connection.
    pub fn needs_rollover(&self) -> bool {
        self.elapsed() >= self.rollover_after
    }
}

impl Default for SessionTimer {
    fn default() -> Self {
        Self::new()
    }
}

/// Reliability chain state for mid-utterance WS failure.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FailureAction {
    /// First failure: retry the WebSocket once.
    RetryWs,
    /// Second failure (or retry also failed): batch fallback.
    BatchFallback,
    /// Give up (batch also failed upstream).
    Abort,
}

/// Decide the next action after a WS failure.
pub fn failure_action(ws_failures: u32, batch_attempted: bool) -> FailureAction {
    if ws_failures <= 1 && !batch_attempted {
        FailureAction::RetryWs
    } else if !batch_attempted {
        FailureAction::BatchFallback
    } else {
        FailureAction::Abort
    }
}

// ---------- Live WebSocket client ----------

type WsStream =
    tokio_tungstenite::WebSocketStream<tokio_tungstenite::MaybeTlsStream<tokio::net::TcpStream>>;

/// Build the Gemini Live API WebSocket endpoint URL.
pub fn ws_url(api_key: &str) -> String {
    let ws_base = API_BASE.replacen("https://", "wss://", 1);
    format!(
        "{ws_base}/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key={api_key}"
    )
}

/// Decode incoming WS frames; Gemini Live sends JSON as either Text or Binary.
fn decode_ws_message(msg: Message) -> Result<Option<String>, LiveError> {
    match msg {
        Message::Text(t) => Ok(Some(t)),
        Message::Binary(b) => Ok(String::from_utf8(b).ok()),
        Message::Close(Some(cf)) if !cf.reason.is_empty() => {
            Err(LiveError::Protocol(format!("{} ({})", cf.reason, cf.code)))
        }
        Message::Close(_) => Err(LiveError::Closed),
        _ => Ok(None),
    }
}

/// An active live transcription session.
pub struct LiveSession {
    ws: WsStream,
    tracker: TranscriptTracker,
    timer: SessionTimer,
    ws_failures: u32,
    batch_attempted: bool,
    pub config: LiveConfig,
}

impl LiveSession {
    /// Connect to the Live API and send the setup message.
    pub async fn connect(config: LiveConfig) -> Result<Self, LiveError> {
        let url = ws_url(&config.api_key);
        let (ws, _resp) = tokio_tungstenite::connect_async(&url)
            .await
            .map_err(|e| LiveError::Connect(e.to_string()))?;
        let mut session = Self {
            ws,
            tracker: TranscriptTracker::new(),
            timer: SessionTimer::new(),
            ws_failures: 0,
            batch_attempted: false,
            config,
        };
        session
            .send_json(&build_setup_message(&session.config))
            .await?;
        // Wait for setupComplete (bounded).
        let deadline = Instant::now() + Duration::from_secs(10);
        loop {
            match tokio::time::timeout_at(
                tokio::time::Instant::from_std(deadline),
                session.ws.next(),
            )
            .await
            {
                Ok(Some(Ok(msg))) => {
                    if let Some(t) = decode_ws_message(msg)? {
                        match parse_server_frame(&t) {
                            ParsedFrame::SetupComplete => break,
                            ParsedFrame::Error(e) => return Err(LiveError::Protocol(e)),
                            _ => continue,
                        }
                    }
                }
                Ok(Some(Err(e))) => {
                    return Err(LiveError::Protocol(e.to_string()));
                }
                Ok(None) => return Err(LiveError::Closed),
                Err(_) => return Err(LiveError::Timeout("setupComplete".into())),
            }
        }
        Ok(session)
    }

    async fn send_json(&mut self, v: &serde_json::Value) -> Result<(), LiveError> {
        self.ws
            .send(Message::Text(v.to_string()))
            .await
            .map_err(|e| LiveError::Protocol(e.to_string()))
    }

    /// Stream one PCM chunk (typically CHUNK_BYTES of s16le 16 kHz mono).
    pub async fn send_audio(&mut self, pcm: &[u8]) -> Result<(), LiveError> {
        if pcm.is_empty() {
            return Ok(());
        }
        self.send_json(&build_audio_message(pcm)).await
    }

    /// Signal end of speech (hybrid VAD client signal).
    pub async fn send_stream_end(&mut self) -> Result<(), LiveError> {
        self.send_json(&build_stream_end_message()).await
    }

    /// Wait out the post-stream-end drain window for the final transcript.
    pub async fn drain(&mut self) -> Result<Vec<LiveEvent>, LiveError> {
        let deadline = Instant::now() + Duration::from_millis(DRAIN_WINDOW_MS);
        let mut events = Vec::new();
        while Instant::now() < deadline {
            let remaining = deadline.saturating_duration_since(Instant::now());
            match tokio::time::timeout(remaining, self.ws.next()).await {
                Ok(Some(Ok(msg))) => {
                    if let Some(t) = decode_ws_message(msg)? {
                        if let Some(ev) = self.handle_frame(&t) {
                            let is_done = matches!(ev, LiveEvent::Final(_) | LiveEvent::Drained);
                            events.push(ev);
                            if is_done {
                                break;
                            }
                        }
                    }
                }
                Ok(Some(Err(e))) => return Err(LiveError::Protocol(e.to_string())),
                Ok(None) => return Err(LiveError::Closed),
                Err(_) => break,
            }
        }
        Ok(events)
    }

    /// Read the next server event (partials arrive while recording).
    pub async fn next_event(&mut self) -> Result<LiveEvent, LiveError> {
        loop {
            match self.ws.next().await {
                Some(Ok(msg)) => match decode_ws_message(msg) {
                    Ok(Some(t)) => {
                        if let Some(ev) = self.handle_frame(&t) {
                            return Ok(ev);
                        }
                    }
                    Ok(None) => continue,
                    Err(e) => {
                        self.ws_failures += 1;
                        return Err(e);
                    }
                },
                Some(Err(e)) => {
                    self.ws_failures += 1;
                    return Err(LiveError::Protocol(e.to_string()));
                }
                None => {
                    self.ws_failures += 1;
                    return Err(LiveError::Closed);
                }
            }
        }
    }

    fn handle_frame(&mut self, text: &str) -> Option<LiveEvent> {
        match parse_server_frame(text) {
            ParsedFrame::SetupComplete => None,
            ParsedFrame::Ignored => None,
            ParsedFrame::Error(m) => Some(LiveEvent::Warning(m)),
            ParsedFrame::Transcript {
                cumulative,
                turn_complete,
                interrupted,
            } => self.tracker.apply(&cumulative, turn_complete, interrupted),
        }
    }

    /// Full transcript so far (finalized turns + current partial).
    pub fn transcript(&self) -> String {
        self.tracker.transcript()
    }

    pub fn needs_rollover(&self) -> bool {
        self.timer.needs_rollover()
    }

    /// What to do after a transport failure.
    pub fn failure_action(&self) -> FailureAction {
        failure_action(self.ws_failures, self.batch_attempted)
    }

    pub fn mark_batch_attempted(&mut self) {
        self.batch_attempted = true;
    }

    /// Buffered PCM for the batch fallback — supplied by caller from the
    /// RAM ring buffer (never disk).
    pub async fn close(mut self) {
        // ws dropped -> TCP close.
        let _ = self.ws.close(None).await;
    }
}

#[derive(Debug, thiserror::Error)]
pub enum LiveError {
    #[error("failed to connect to Live API: {0}")]
    Connect(String),
    #[error("protocol error: {0}")]
    Protocol(String),
    #[error("connection closed by peer")]
    Closed,
    #[error("timed out waiting for {0}")]
    Timeout(String),
}

/// Build the unary batch-transcription request body (pure, unit-tested).
pub fn build_batch_request(pcm: &[u8]) -> serde_json::Value {
    use base64::Engine;
    serde_json::json!({
        "contents": [{
            "role": "user",
            "parts": [{
                "inline_data": {
                    "mime_type": "audio/pcm;rate=16000",
                    "data": base64::engine::general_purpose::STANDARD.encode(pcm),
                }
            }]
        }],
        "generationConfig": { "responseModalities": ["TEXT"] }
    })
}

/// Extract transcript text from a generateContent response (pure).
pub fn parse_batch_response(body: &serde_json::Value) -> Result<String, BatchError> {
    let parts = body
        .pointer("/candidates/0/content/parts")
        .and_then(|p| p.as_array())
        .ok_or_else(|| BatchError::Malformed("no candidates".into()))?;
    let text: String = parts
        .iter()
        .filter_map(|p| p.get("text").and_then(|t| t.as_str()))
        .collect::<Vec<_>>()
        .join("");
    if text.trim().is_empty() {
        return Err(BatchError::Malformed("empty transcript".into()));
    }
    Ok(text)
}

/// Batch fallback: send buffered PCM to gemini-3.5-transcribe (unary).
/// The buffer comes from the RAM ring buffer — audio never touches disk.
/// The unary path accepts up to 1 hour; sessions cap at 10 minutes.
pub async fn batch_transcribe(api_key: &str, pcm: &[u8]) -> Result<String, BatchError> {
    batch_transcribe_model(api_key, pcm, None).await
}

/// Batch transcription with an optional model override.
pub async fn batch_transcribe_model(
    api_key: &str,
    pcm: &[u8],
    model: Option<&str>,
) -> Result<String, BatchError> {
    use crate::gemini::MODEL_TRANSCRIBE_BATCH;

    let model = model.unwrap_or(MODEL_TRANSCRIBE_BATCH);
    let model = model.strip_prefix("models/").unwrap_or(model);
    let url = format!("{API_BASE}/v1beta/models/{model}:generateContent");
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(60))
        .build()
        .map_err(|e| BatchError::Http(e.to_string()))?;
    let resp = client
        .post(&url)
        .header("x-goog-api-key", api_key)
        .json(&build_batch_request(pcm))
        .send()
        .await
        .map_err(|e| BatchError::Http(e.to_string()))?;
    if !resp.status().is_success() {
        return Err(BatchError::Http(format!("HTTP {}", resp.status())));
    }
    let body: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| BatchError::Malformed(e.to_string()))?;
    parse_batch_response(&body)
}

#[derive(Debug, thiserror::Error)]
pub enum BatchError {
    #[error("batch request failed: {0}")]
    Http(String),
    #[error("malformed batch response: {0}")]
    Malformed(String),
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::audio::CHUNK_BYTES;

    // --- Wire format tests ---

    #[test]
    fn setup_message_uses_smart_mode_and_pcm_mime() {
        let cfg = LiveConfig {
            api_key: "k".into(),
            custom_vocabulary: vec!["tokio".into(), "reqwest".into()],
            smart: true,
            hybrid_vad: true,
            session_label: None,
            model: None,
            language_codes: vec!["en".into()],
        };
        let v = build_setup_message(&cfg);
        assert_eq!(v["setup"]["model"], "models/gemini-3.5-transcribe-live");
        assert!(v["setup"]["generationConfig"]["inputAudioTranscription"].is_null());
        assert_eq!(v["setup"]["inputAudioTranscription"]["mode"], "smart");
        assert_eq!(
            v["setup"]["inputAudioTranscription"]["customVocabulary"][0],
            "tokio"
        );
        assert_eq!(
            v["setup"]["inputAudioTranscription"]["languageCodes"][0],
            "en"
        );
        assert_eq!(
            v["setup"]["realtimeInputConfig"]["automaticActivityDetection"]["disabled"],
            false
        );
        assert_eq!(
            v["setup"]["realtimeInputConfig"]["automaticActivityDetection"]["prefixPaddingMs"],
            120
        );
        assert_eq!(
            v["setup"]["realtimeInputConfig"]["automaticActivityDetection"]["silenceDurationMs"],
            750
        );
    }

    #[test]
    fn ws_url_uses_wss_scheme() {
        let url = ws_url("test-key");
        assert!(url.starts_with("wss://generativelanguage.googleapis.com/ws/"));
        assert!(url.ends_with("?key=test-key"));
    }

    #[test]
    fn decode_ws_message_handles_text_binary_and_close() {
        use tokio_tungstenite::tungstenite::protocol::{frame::coding::CloseCode, CloseFrame};

        let bin = Message::Binary(br#"{"setupComplete":{}}"#.to_vec());
        assert_eq!(
            decode_ws_message(bin).unwrap().as_deref(),
            Some(r#"{"setupComplete":{}}"#)
        );
        let txt = Message::Text(r#"{"setupComplete":{}}"#.into());
        assert_eq!(
            decode_ws_message(txt).unwrap().as_deref(),
            Some(r#"{"setupComplete":{}}"#)
        );
        let close = Message::Close(Some(CloseFrame {
            code: CloseCode::Invalid,
            reason: "bad field".into(),
        }));
        assert!(
            matches!(decode_ws_message(close), Err(LiveError::Protocol(m)) if m.contains("bad field"))
        );
    }

    #[test]
    fn audio_message_is_base64_pcm_16k() {
        let v = build_audio_message(&[0u8; CHUNK_BYTES]);
        let mime = v["realtimeInput"]["audio"]["mimeType"].as_str().unwrap();
        assert_eq!(mime, "audio/pcm;rate=16000");
        assert!(!v["realtimeInput"]["audio"]["data"]
            .as_str()
            .unwrap()
            .is_empty());
    }

    #[test]
    fn stream_end_message_shape() {
        let v = build_stream_end_message();
        assert_eq!(v["realtimeInput"]["audioStreamEnd"], true);
    }

    // --- Cumulative transcript quirk (recorded-frame replay) ---

    #[test]
    fn cumulative_transcript_replaces_never_appends() {
        let mut t = TranscriptTracker::new();
        // Simulated server frames: text grows cumulatively per turn.
        let f1 = r#"{"serverContent":{"inputTranscription":{"text":"add a"}}}"#;
        let f2 = r#"{"serverContent":{"inputTranscription":{"text":"add a retry"}}}"#;
        let f3 = r#"{"serverContent":{"inputTranscription":{"text":"add a retry loop"},"turnComplete":true}}"#;

        match parse_server_frame(f1) {
            ParsedFrame::Transcript { cumulative, .. } => {
                assert!(
                    matches!(t.apply(&cumulative, false, false), Some(LiveEvent::Partial(p)) if p == "add a")
                );
            }
            other => panic!("unexpected {other:?}"),
        }
        match parse_server_frame(f2) {
            ParsedFrame::Transcript { cumulative, .. } => {
                assert!(
                    matches!(t.apply(&cumulative, false, false), Some(LiveEvent::Partial(p)) if p == "add a retry")
                );
            }
            other => panic!("unexpected {other:?}"),
        }
        match parse_server_frame(f3) {
            ParsedFrame::Transcript {
                cumulative,
                turn_complete,
                interrupted,
            } => {
                assert!(turn_complete && !interrupted);
                assert!(
                    matches!(t.apply(&cumulative, true, false), Some(LiveEvent::Final(p)) if p == "add a retry loop")
                );
            }
            other => panic!("unexpected {other:?}"),
        }
        assert_eq!(t.transcript(), "add a retry loop");
    }

    #[test]
    fn interim_transcription_updates_partial_and_final_replaces() {
        let mut t = TranscriptTracker::new();
        let f_interim = r#"{"serverContent":{"interimInputTranscription":{"text":"uh add"}}}"#;
        let f_final =
            r#"{"serverContent":{"inputTranscription":{"text":"add"},"turnComplete":true}}"#;
        match parse_server_frame(f_interim) {
            ParsedFrame::Transcript {
                cumulative,
                turn_complete,
                interrupted,
            } => {
                assert!(!turn_complete && !interrupted);
                assert!(
                    matches!(t.apply(&cumulative, false, false), Some(LiveEvent::Partial(p)) if p == "uh add")
                );
            }
            other => panic!("unexpected {other:?}"),
        }
        match parse_server_frame(f_final) {
            ParsedFrame::Transcript {
                cumulative,
                turn_complete,
                interrupted,
            } => {
                assert!(turn_complete && !interrupted);
                assert!(
                    matches!(t.apply(&cumulative, true, false), Some(LiveEvent::Final(p)) if p == "add")
                );
            }
            other => panic!("unexpected {other:?}"),
        }
        assert_eq!(t.transcript(), "add");
    }

    #[test]
    fn generation_complete_in_separate_frame_finalizes_transcript() {
        let mut t = TranscriptTracker::new();
        let f1 = r#"{"serverContent":{"inputTranscription":{"text":"Fix terminal pasting."}}}"#;
        let f2 = r#"{"serverContent":{"generationComplete":true}}"#;
        match parse_server_frame(f1) {
            ParsedFrame::Transcript {
                cumulative,
                turn_complete,
                interrupted,
            } => {
                assert!(!turn_complete && !interrupted);
                assert!(matches!(
                    t.apply(&cumulative, turn_complete, interrupted),
                    Some(LiveEvent::Partial(p)) if p == "Fix terminal pasting."
                ));
            }
            other => panic!("unexpected {other:?}"),
        }
        match parse_server_frame(f2) {
            ParsedFrame::Transcript {
                cumulative,
                turn_complete,
                interrupted,
            } => {
                assert!(cumulative.is_empty() && turn_complete && !interrupted);
                assert!(matches!(
                    t.apply(&cumulative, turn_complete, interrupted),
                    Some(LiveEvent::Final(p)) if p == "Fix terminal pasting."
                ));
            }
            other => panic!("unexpected {other:?}"),
        }
        assert_eq!(t.transcript(), "Fix terminal pasting.");
    }

    #[test]
    fn multi_turn_transcript_joins_with_space() {
        let mut t = TranscriptTracker::new();
        let frames = [("hello", true), ("world", true)];
        for (text, done) in frames {
            let _ = t.apply(text, done, false);
        }
        assert_eq!(t.transcript(), "hello world");
    }

    #[test]
    fn interrupted_turn_finalizes_partial() {
        let mut t = TranscriptTracker::new();
        let _ = t.apply("partial words", false, false);
        let ev = t.apply("", false, true);
        assert!(matches!(ev, Some(LiveEvent::Final(p)) if p == "partial words"));
    }

    #[test]
    fn parse_ignores_non_transcript_frames() {
        assert_eq!(
            parse_server_frame(r#"{"toolCall":{}}"#),
            ParsedFrame::Ignored
        );
        assert_eq!(
            parse_server_frame(r#"{"setupComplete":{}}"#),
            ParsedFrame::SetupComplete
        );
        assert!(matches!(
            parse_server_frame(r#"{"error":{"message":"quota"}}"#),
            ParsedFrame::Error(m) if m == "quota"
        ));
        assert_eq!(parse_server_frame("not json"), ParsedFrame::Ignored);
    }

    // --- Session rollover ---

    #[test]
    fn rollover_at_9_minutes() {
        let timer = SessionTimer::with_rollover_after(Duration::from_millis(1));
        std::thread::sleep(Duration::from_millis(5));
        assert!(timer.needs_rollover());
        let fresh = SessionTimer::new();
        assert!(!fresh.needs_rollover());
    }

    // --- Reliability chain ---

    #[test]
    fn failure_chain_retry_then_batch() {
        assert_eq!(failure_action(1, false), FailureAction::RetryWs);
        assert_eq!(failure_action(2, false), FailureAction::BatchFallback);
        assert_eq!(failure_action(1, true), FailureAction::Abort);
        assert_eq!(failure_action(5, true), FailureAction::Abort);
    }

    #[test]
    fn live_session_cap_is_under_ten_minutes() {
        const { assert!(LIVE_SESSION_ROLLOVER_SECS < 600) };
        assert_eq!(LIVE_SESSION_ROLLOVER_SECS, 540);
    }

    // --- Batch fallback (mocked response shapes) ---

    #[test]
    fn batch_request_uses_inline_pcm_data() {
        let v = build_batch_request(&[1, 2, 3, 4]);
        let mime = v["contents"][0]["parts"][0]["inline_data"]["mime_type"]
            .as_str()
            .unwrap();
        assert_eq!(mime, "audio/pcm;rate=16000");
        assert!(!v["contents"][0]["parts"][0]["inline_data"]["data"]
            .as_str()
            .unwrap()
            .is_empty());
    }

    #[test]
    fn batch_response_parses_candidate_text() {
        let body = serde_json::json!({
            "candidates": [{
                "content": { "parts": [{ "text": "hello " }, { "text": "world" }] }
            }]
        });
        assert_eq!(parse_batch_response(&body).unwrap(), "hello world");
    }

    #[test]
    fn batch_response_rejects_empty_and_malformed() {
        assert!(parse_batch_response(&serde_json::json!({})).is_err());
        let empty = serde_json::json!({"candidates":[{"content":{"parts":[{"text":"  "}]}}]});
        assert!(parse_batch_response(&empty).is_err());
    }
}
