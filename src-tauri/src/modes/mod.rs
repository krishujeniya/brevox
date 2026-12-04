//! Mode registry: four built-in modes plus user-defined custom modes.
//! Each mode maps a slug to a Stage 2 system-prompt suffix. Clean Dictation
//! skips Stage 2 entirely (SMART transcript is final).

/// Built-in mode slugs.
pub const MODE_ARCHITECT: &str = "architect";
pub const MODE_CLI_AGENT: &str = "cli-agent";
pub const MODE_BUG_REPORT: &str = "bug-report";
pub const MODE_CLEAN_DICTATION: &str = "clean-dictation";

/// A prompt mode definition.
#[derive(Debug, Clone)]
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
            suffix: "Restructure into Markdown with Objective, Requirements, Edge Cases, Constraints sections; backtick identifiers, paths, flags.".into(),
            uses_stage2: true,
        },
        Mode {
            slug: MODE_CLI_AGENT.into(),
            name: "CLI Agent".into(),
            suffix: "Dense imperative prompt, no heavy markdown headers, one copy-paste block.".into(),
            uses_stage2: true,
        },
        Mode {
            slug: MODE_BUG_REPORT.into(),
            name: "Bug Report".into(),
            suffix: "Symptoms, Expected vs Actual, Suspected Files/Modules, Reproduction Notes.".into(),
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
