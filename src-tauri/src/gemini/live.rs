//! Stage 1: gemini-3.5-transcribe-live WebSocket client.
//!
//! Streams 16 kHz mono s16le PCM in ~100 ms chunks. SMART mode removes
//! disfluencies server-side. input_transcription.text is CUMULATIVE per
//! turn — the client replaces, never appends. Sessions roll over at 9 min.
//! On WS failure: retry once, then fall back to batch gemini-3.5-transcribe.

/// Streaming partial transcript event delivered to the UI.
#[derive(Debug, Clone)]
pub struct PartialTranscript {
    pub text: String,
    pub is_final: bool,
}

/// Configuration for a live transcription session.
#[derive(Debug, Clone)]
pub struct LiveConfig {
    pub api_key: String,
    pub custom_vocabulary: Vec<String>,
    /// Use SMART mode (filler removal, self-correction, punctuation).
    pub smart: bool,
    /// Hybrid VAD: client signals end-of-speech; server VAD is fallback.
    pub hybrid_vad: bool,
}

/// Handle to an active live session.
pub struct LiveSession;

/// Establish a WebSocket session to the Live API.
/// Stubbed in phase 1; implemented with tokio-tungstenite in phase 2.
pub async fn connect(_config: LiveConfig) -> Result<LiveSession, LiveError> {
    Err(LiveError::NotImplemented)
}

#[derive(Debug, thiserror::Error)]
pub enum LiveError {
    #[error("not implemented yet")]
    NotImplemented,
}

#[cfg(test)]
mod tests {
    #[test]
    fn live_config_defaults() {
        let cfg = super::LiveConfig {
            api_key: String::new(),
            custom_vocabulary: vec![],
            smart: true,
            hybrid_vad: true,
        };
        assert!(cfg.smart && cfg.hybrid_vad);
    }
}
