//! Mode registry: four built-in modes plus user-defined custom modes.
//! Each mode maps a slug to a Stage 2 system-prompt suffix. Clean Dictation
//! skips Stage 2 entirely (SMART transcript is final).

/// Built-in mode slugs.
pub const MODE_ARCHITECT: &str = "architect";
pub const MODE_CLI_AGENT: &str = "cli-agent";
pub const MODE_BUG_REPORT: &str = "bug-report";
pub const MODE_CLEAN_DICTATION: &str = "clean-dictation";

/// A prompt mode definition.
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct Mode {
    pub slug: String,
    pub name: String,
    /// System-prompt suffix sent to Stage 2 (empty for clean-dictation).
    pub suffix: String,
    /// Whether Stage 2 structuring runs for this mode.
    pub uses_stage2: bool,
}

/// Return the built-in modes.
pub fn builtin_modes() -> Vec<Mode> {
    vec![
        Mode {
            slug: MODE_ARCHITECT.into(),
            name: "Architect".into(),
            suffix: "Format as concise Markdown using only grounded sections from `Objective`, `Requirements`, `Constraints`, `Edge Cases` (omit empty sections); backtick identifiers, paths, flags.".into(),
            uses_stage2: true,
        },
        Mode {
            slug: MODE_CLI_AGENT.into(),
            name: "CLI Agent".into(),
            suffix: "One dense, imperative copy-paste block with no markdown headers; keep exact commands, paths, symbols, and flags backticked.".into(),
            uses_stage2: true,
        },
        Mode {
            slug: MODE_BUG_REPORT.into(),
            name: "Bug Report".into(),
            suffix: "Format using only grounded sections from `Symptoms`, `Expected vs Actual`, `Suspected Files/Modules`, `Reproduction Notes` (omit unmentioned sections; never blame Active app unless named in Transcript).".into(),
            uses_stage2: true,
        },
        Mode {
            slug: MODE_CLEAN_DICTATION.into(),
            name: "Clean Dictation".into(),
            suffix: String::new(),
            uses_stage2: false,
        },
    ]
}

/// Look up a built-in mode by slug.
pub fn get_mode(slug: &str) -> Option<Mode> {
    builtin_modes().into_iter().find(|m| m.slug == slug)
}

/// Resolve a mode by slug: built-ins first, then user custom modes.
/// Custom modes always use Stage 2 (they carry a suffix).
pub fn resolve_mode(slug: &str, custom: &[Mode]) -> Option<Mode> {
    get_mode(slug).or_else(|| custom.iter().find(|m| m.slug == slug).cloned())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn four_builtin_modes() {
        assert_eq!(builtin_modes().len(), 4);
    }

    #[test]
    fn clean_dictation_skips_stage2() {
        let m = get_mode(MODE_CLEAN_DICTATION).unwrap();
        assert!(!m.uses_stage2);
    }

    #[test]
    fn architect_is_default_and_uses_stage2() {
        let m = get_mode(MODE_ARCHITECT).unwrap();
        assert!(m.uses_stage2);
    }
}
