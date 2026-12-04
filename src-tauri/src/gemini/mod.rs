//! Gemini API clients: Stage 1 live transcription (WebSocket) and
//! Stage 2 prompt structuring (REST). All network is mocked in tests.

pub mod architect;
pub mod live;

/// Shared constants for the Gemini integration.
pub const API_BASE: &str = "https://generativelanguage.googleapis.com";
/// Stage 1 model: streaming transcription with SMART mode.
pub const MODEL_TRANSCRIBE_LIVE: &str = "gemini-3.5-transcribe-live";
/// Stage 1 batch fallback model.
pub const MODEL_TRANSCRIBE_BATCH: &str = "gemini-3.5-transcribe";
/// Stage 2 model: fast structuring.
pub const MODEL_ARCHITECT: &str = "gemini-3.5-flash-lite";
/// Stage 2 hard output cap (tokens).
pub const STAGE2_MAX_OUTPUT_TOKENS: u32 = 400;
/// Live session cap is 10 min; rollover at 9 min.
pub const LIVE_SESSION_ROLLOVER_SECS: u64 = 9 * 60;

#[cfg(test)]
mod tests {
    #[test]
    fn network_allowlist_is_single_host() {
        assert_eq!(super::API_BASE, "https://generativelanguage.googleapis.com");
        assert!(super::API_BASE.starts_with("https://"));
    }
}
