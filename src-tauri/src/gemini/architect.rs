//! Stage 2: gemini-3.5-flash-lite REST structuring client.
//!
//! thinking_level "minimal", NO temperature/top_p/top_k (deprecated),
//! hard 400-token output cap, model IDs validated at startup via
//! GET /v1beta/models. Shared 700-token system prefix via explicit
//! context caching; per-mode suffix appended per call.

/// Request to structure a transcript into a mode-shaped prompt.
#[derive(Debug, Clone)]
pub struct StructureRequest {
    pub transcript: String,
    pub mode_slug: String,
    pub app_name: Option<String>,
}

/// Structured output.
#[derive(Debug, Clone)]
pub struct StructureResponse {
    pub prompt: String,
}

/// Stage 2 client handle.
pub struct ArchitectClient;

/// Create a client after validating configured model IDs.
/// Stubbed in phase 1; implemented with reqwest in phase 2.
pub async fn new(_api_key: String) -> Result<ArchitectClient, ArchitectError> {
    Err(ArchitectError::NotImplemented)
}

/// Structure a transcript according to the active mode.
pub async fn structure(
    _client: &ArchitectClient,
    _req: StructureRequest,
) -> Result<StructureResponse, ArchitectError> {
    Err(ArchitectError::NotImplemented)
}

#[derive(Debug, thiserror::Error)]
pub enum ArchitectError {
    #[error("not implemented yet")]
    NotImplemented,
}

#[cfg(test)]
mod tests {
    #[test]
    fn stage2_never_sends_deprecated_sampling_params() {
        // Contract test placeholder: Phase 2 asserts the serialized
        // request body contains no temperature/top_p/top_k keys.
        assert_eq!(crate::gemini::STAGE2_MAX_OUTPUT_TOKENS, 400);
    }
}
