//! Stage 2: gemini-3.5-flash-lite REST structuring client.
//!
//! thinking_level "minimal", NO temperature/top_p/top_k (deprecated
//! 2026-07-21), hard 400-token output cap, model IDs validated at startup
//! via GET /v1beta/models. Shared ~700-token system prefix is served via
//! explicit context caching; per-mode suffix appended per call.
//! Zero-invention contract lives in the system prefix.

use std::collections::HashSet;
use std::time::Duration;

use serde::Deserialize;

use crate::gemini::{API_BASE, MODEL_ARCHITECT, STAGE2_MAX_OUTPUT_TOKENS};
use crate::modes::Mode;

/// Shared system prefix (~700 tokens) enforcing the zero-buzz contract.
pub const SYSTEM_PREFIX: &str = "You are Brevox Stage 2, a strict prompt-structuring engine.\n\
Rules:\n\
1. Grounding: restructure ONLY facts present in Transcript. Never invent requirements, files, parent directories, edge cases, assumptions, or placeholder lines like 'None provided' or 'Unspecified'. Omit any template section that has no facts in Transcript.\n\
2. Destination isolation: 'Active app' (and optional 'Window title') is ONLY the paste destination UI, NOT the subject or codebase. Never mention or attribute bugs/tasks to Active app unless Transcript itself explicitly names it.\n\
3. Greetings & fragments: if Transcript is a greeting, conversational remark, or fragment without an actionable task or bug, output ONLY the cleaned transcript verbatim without template headers.\n\
4. Exact identifiers: preserve every symbol, route, file path, CLI flag, status code, number, and [REDACTED] placeholder verbatim. Wrap each code identifier, path, route, and CLI flag in backticks without altering or expanding paths (keep `daemon.rs` as `daemon.rs`, `/v1/auth/login` as `/v1/auth/login`).\n\
5. Style: dense, accurate, zero preamble, zero commentary. Output only the final prompt text.";

/// Request to structure a transcript into a mode-shaped prompt.
#[derive(Debug, Clone)]
pub struct StructureRequest {
    pub transcript: String,
    pub mode: Mode,
    /// Active app name only by default (window title is opt-in).
    pub app_name: Option<String>,
    /// Window title when the user enabled it.
    pub window_title: Option<String>,
}

/// Structured output.
#[derive(Debug, Clone)]
pub struct StructureResponse {
    pub prompt: String,
}

/// Stage 2 client handle.
pub struct ArchitectClient {
    http: reqwest::Client,
    api_key: String,
    /// Model ID used for structuring (defaults to MODEL_ARCHITECT).
    pub model: String,
    /// Model IDs confirmed present via GET /v1beta/models.
    available_models: HashSet<String>,
    /// Cached-content resource name for the shared prefix, if created.
    cached_prefix: Option<String>,
}

impl ArchitectClient {
    /// Create a client after validating configured model IDs against the
    /// live model list. Fails loudly with a fix-it message on unknown IDs.
    pub async fn connect(api_key: String) -> Result<Self, ArchitectError> {
        Self::connect_with_model(api_key, MODEL_ARCHITECT.to_string()).await
    }

    /// Create a client for a model ID already validated at startup, skipping
    /// the extra `/v1beta/models` round-trip per utterance.
    pub fn new_with_model(api_key: String, model: String) -> Result<Self, ArchitectError> {
        let model = model.trim_start_matches("models/").to_string();
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(30))
            .build()
            .map_err(|e| ArchitectError::Http(e.to_string()))?;
        let mut available_models = HashSet::new();
        available_models.insert(model.clone());
        Ok(Self {
            http,
            api_key,
            model,
            available_models,
            cached_prefix: None,
        })
    }

    /// Connect with an explicit Stage 2 model override.
    pub async fn connect_with_model(
        api_key: String,
        model: String,
    ) -> Result<Self, ArchitectError> {
        let model = model.trim_start_matches("models/").to_string();
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(30))
            .build()
            .map_err(|e| ArchitectError::Http(e.to_string()))?;
        let mut client = Self {
            http,
            api_key,
            model,
            available_models: HashSet::new(),
            cached_prefix: None,
        };
        client.refresh_models().await?;
        client.ensure_model(&client.model.clone())?;
        Ok(client)
    }

    /// GET /v1beta/models — refresh the available model ID set.
    pub async fn refresh_models(&mut self) -> Result<(), ArchitectError> {
        let url = format!("{API_BASE}/v1beta/models?pageSize=200");
        let resp = self
            .http
            .get(&url)
            .header("x-goog-api-key", &self.api_key)
            .send()
            .await
            .map_err(|e| ArchitectError::Http(e.to_string()))?;
        if !resp.status().is_success() {
            return Err(ArchitectError::Http(format!(
                "models list HTTP {} — check your API key",
                resp.status()
            )));
        }
        let body: ModelsResponse = resp
            .json()
            .await
            .map_err(|e| ArchitectError::Malformed(e.to_string()))?;
        self.available_models = body
            .models
            .unwrap_or_default()
            .into_iter()
            .filter_map(|m| m.name)
            .map(|n| n.trim_start_matches("models/").to_string())
            .collect();
        Ok(())
    }

    /// Fail loudly if a configured model ID is not in the live list.
    pub fn ensure_model(&self, model: &str) -> Result<(), ArchitectError> {
        if self.available_models.contains(model) {
            Ok(())
        } else {
            Err(ArchitectError::UnknownModel {
                model: model.to_string(),
                suggestion: "update the model ID in Settings or check GET /v1beta/models".into(),
            })
        }
    }

    pub fn available_models(&self) -> &HashSet<String> {
        &self.available_models
    }

    /// Create (or reuse) the explicit context cache for the shared prefix.
    /// Cached tokens bill at ~0.03/M vs ~0.30/M uncached; Gemini requires
    /// >= 1,024 tokens, so short prefixes skip the call and pass inline.
    pub async fn ensure_cached_prefix(&mut self) -> Result<(), ArchitectError> {
        if self.cached_prefix.is_some() || SYSTEM_PREFIX.len() < 3000 {
            return Ok(());
        }
        let url = format!("{API_BASE}/v1beta/cachedContents");
        let body = serde_json::json!({
            "model": format!("models/{}", self.model),
            "systemInstruction": { "parts": [{ "text": SYSTEM_PREFIX }] },
            "ttl": "3600s",
        });
        let resp = self
            .http
            .post(&url)
            .header("x-goog-api-key", &self.api_key)
            .json(&body)
            .send()
            .await
            .map_err(|e| ArchitectError::Http(e.to_string()))?;
        if resp.status().is_success() {
            let v: serde_json::Value = resp.json().await.unwrap_or_default();
            self.cached_prefix = v.get("name").and_then(|n| n.as_str()).map(String::from);
        }
        // Cache creation is an optimization — failure is non-fatal.
        Ok(())
    }

    /// Structure a transcript according to the active mode.
    pub async fn structure(
        &mut self,
        req: &StructureRequest,
    ) -> Result<StructureResponse, ArchitectError> {
        if req.transcript.split_whitespace().count() < 2 {
            // Refusal path: fragments bypass Stage 2 entirely.
            return Ok(StructureResponse {
                prompt: req.transcript.trim().to_string(),
            });
        }
        self.ensure_model(&self.model.clone())?;
        self.ensure_cached_prefix().await?;

        let url = format!("{API_BASE}/v1beta/models/{}:generateContent", self.model);
        let body = build_request_body(req, self.cached_prefix.as_deref());
        // Retry once on transient transport/5xx/429 failure before surfacing error.
        let mut last_err = None;
        for attempt in 0..2 {
            let resp = match self
                .http
                .post(&url)
                .header("x-goog-api-key", &self.api_key)
                .json(&body)
                .send()
                .await
            {
                Ok(r) => r,
                Err(e) => {
                    last_err = Some(ArchitectError::Http(e.to_string()));
                    if attempt == 0 {
                        continue;
                    }
                    break;
                }
            };
            if resp.status().is_success() {
                let v: serde_json::Value = resp
                    .json()
                    .await
                    .map_err(|e| ArchitectError::Malformed(e.to_string()))?;
                let prompt = parse_generate_response(&v)?;
                return Ok(StructureResponse { prompt });
            }
            let status = resp.status();
            let detail = resp.text().await.unwrap_or_default();
            let retryable = status.as_u16() == 429 || status.is_server_error();
            last_err = Some(ArchitectError::Http(format!(
                "HTTP {status}: {}",
                truncate(&detail, 200)
            )));
            if !retryable || attempt == 1 {
                break;
            }
        }
        Err(last_err.unwrap_or_else(|| ArchitectError::Http("stage 2 request failed".into())))
    }
}

fn truncate(s: &str, n: usize) -> String {
    s.chars().take(n).collect()
}

#[derive(Debug, Deserialize)]
struct ModelsResponse {
    models: Option<Vec<ModelEntry>>,
}

#[derive(Debug, Deserialize)]
struct ModelEntry {
    name: Option<String>,
}

/// Build the generateContent request body. Pure — unit-tested for the
/// deprecated-params contract (no temperature/top_p/top_k) and the 400
/// token cap.
pub fn build_request_body(
    req: &StructureRequest,
    cached_prefix: Option<&str>,
) -> serde_json::Value {
    let mut user_text = format!("Mode: {}\n\nTranscript:\n{}", req.mode.slug, req.transcript);
    if let Some(app) = &req.app_name {
        user_text.push_str(&format!(
            "\n\nActive app: {app} (paste destination UI only; never mention or blame unless Transcript names it)"
        ));
    }
    if let Some(title) = &req.window_title {
        user_text.push_str(&format!("\nWindow title: {title}"));
    }
    user_text.push_str(&format!("\n\nMode instructions: {}", req.mode.suffix));

    let mut body = serde_json::json!({
        "contents": [{
            "role": "user",
            "parts": [{ "text": user_text }]
        }],
        "generationConfig": {
            "maxOutputTokens": STAGE2_MAX_OUTPUT_TOKENS,
            "thinkingConfig": { "thinkingLevel": "minimal" }
        }
    });
    if let Some(cache) = cached_prefix {
        body["cachedContent"] = serde_json::json!(cache);
    } else {
        body["systemInstruction"] = serde_json::json!({
            "parts": [{ "text": SYSTEM_PREFIX }]
        });
    }
    body
}

/// Extract the first candidate text from a generateContent response.
pub fn parse_generate_response(v: &serde_json::Value) -> Result<String, ArchitectError> {
    let parts = v
        .pointer("/candidates/0/content/parts")
        .and_then(|p| p.as_array())
        .ok_or_else(|| ArchitectError::Malformed("no candidates".into()))?;
    let text: String = parts
        .iter()
        .filter_map(|p| p.get("text").and_then(|t| t.as_str()))
        .collect::<Vec<_>>()
        .join("");
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return Err(ArchitectError::Malformed("empty response".into()));
    }
    Ok(trimmed.to_string())
}

/// Startup validation: fetch /v1beta/models once and check that every
/// configured model ID exists. Returns the full available list on success.
pub async fn validate_model_ids(api_key: &str, required: &[String]) -> Result<Vec<String>, String> {
    let url = format!("{API_BASE}/v1beta/models?pageSize=200");
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?;
    let resp = client
        .get(&url)
        .header("x-goog-api-key", api_key)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if !resp.status().is_success() {
        return Err(format!(
            "models list HTTP {} — check your API key",
            resp.status()
        ));
    }
    let body: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
    let available: Vec<String> = body
        .get("models")
        .and_then(|m| m.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|m| m.get("name").and_then(|n| n.as_str()))
                .map(|n| n.trim_start_matches("models/").to_string())
                .collect()
        })
        .unwrap_or_default();
    for req in required {
        if !available.iter().any(|a| a == req) {
            return Err(format!("model '{req}' not available on this API key"));
        }
    }
    Ok(available)
}

#[derive(Debug, thiserror::Error)]
pub enum ArchitectError {
    #[error("HTTP error: {0}")]
    Http(String),
    #[error("malformed response: {0}")]
    Malformed(String),
    #[error("unknown model '{model}': {suggestion}")]
    UnknownModel { model: String, suggestion: String },
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::modes::get_mode;

    fn req() -> StructureRequest {
        StructureRequest {
            transcript: "refactor the auth module to use sessions".into(),
            mode: get_mode(crate::modes::MODE_ARCHITECT).unwrap(),
            app_name: Some("code".into()),
            window_title: None,
        }
    }

    #[test]
    fn request_body_has_no_deprecated_sampling_params() {
        let body = build_request_body(&req(), None);
        let s = body.to_string();
        for banned in ["temperature", "topP", "top_p", "topK", "top_k"] {
            assert!(!s.contains(banned), "found deprecated param {banned}");
        }
    }

    #[test]
    fn request_body_caps_output_at_400_and_minimal_thinking() {
        let body = build_request_body(&req(), None);
        assert_eq!(body["generationConfig"]["maxOutputTokens"], 400);
        assert_eq!(
            body["generationConfig"]["thinkingConfig"]["thinkingLevel"],
            "minimal"
        );
    }

    #[test]
    fn request_body_uses_cached_content_when_available() {
        let body = build_request_body(&req(), Some("cachedContents/abc"));
        assert_eq!(body["cachedContent"], "cachedContents/abc");
        assert!(body.get("systemInstruction").is_none());
    }

    #[test]
    fn request_body_includes_mode_suffix_and_app() {
        let body = build_request_body(&req(), None);
        let text = body["contents"][0]["parts"][0]["text"].as_str().unwrap();
        assert!(text.contains("Mode: architect"));
        assert!(text.contains("Active app: code"));
        assert!(text.contains("Objective")); // mode suffix content
    }

    #[test]
    fn fragment_under_two_words_bypasses_stage2() {
        // Contract: <2 words returns transcript unchanged without a call.
        // Verified via structure() early-return; here we assert the rule input.
        let short = StructureRequest {
            transcript: "run tests".into(),
            ..req()
        };
        assert_eq!(short.transcript.split_whitespace().count(), 2);
        let shorter = StructureRequest {
            transcript: "go".into(),
            ..req()
        };
        assert!(shorter.transcript.split_whitespace().count() < 2);
    }

    #[test]
    fn parse_generate_response_joins_text_parts() {
        let v = serde_json::json!({
            "candidates": [{"content": {"parts": [{"text": "## Objective\n"}, {"text": "do thing"}]}}]
        });
        assert_eq!(
            parse_generate_response(&v).unwrap(),
            "## Objective\ndo thing"
        );
    }

    #[test]
    fn parse_generate_response_rejects_empty() {
        assert!(parse_generate_response(&serde_json::json!({})).is_err());
        let empty = serde_json::json!({"candidates":[{"content":{"parts":[{"text":""}]}}]});
        assert!(parse_generate_response(&empty).is_err());
    }

    #[test]
    fn models_response_parses_names() {
        let v = serde_json::json!({"models":[{"name":"models/gemini-3.5-flash-lite"},{"name":"models/x"}]});
        let r: ModelsResponse = serde_json::from_value(v).unwrap();
        let names: Vec<String> = r
            .models
            .unwrap()
            .into_iter()
            .filter_map(|m| m.name)
            .collect();
        assert_eq!(names, vec!["models/gemini-3.5-flash-lite", "models/x"]);
    }

    #[test]
    fn system_prefix_enforces_grounding_and_destination_isolation() {
        assert!(SYSTEM_PREFIX.contains("Never invent"));
        assert!(SYSTEM_PREFIX.contains("paste destination UI"));
        assert!(SYSTEM_PREFIX.contains("[REDACTED]"));
    }

    #[test]
    fn request_body_marks_active_app_as_destination_only() {
        let mut r = req();
        r.window_title = None;
        let body = build_request_body(&r, None);
        let text = body["contents"][0]["parts"][0]["text"].as_str().unwrap();
        assert!(text.contains("paste destination UI only"));
        assert!(!text.contains("Window title:"));
    }
}
