## Summary

<!-- What does this PR do? Why? -->

## Checklist

- [ ] `cargo check --all-targets`, `cargo test`, `cargo clippy --all-targets -- -D warnings` pass
- [ ] `npm --prefix brevox/app run build` passes
- [ ] New Gemini behavior has mocked unit tests (no live API calls)
- [ ] No secrets/PII/audio written to disk; network stays on the Gemini allowlist
- [ ] Docs updated if user-facing behavior changed
- [ ] Binary size budget still < 15 MiB (`brevox/scripts/check-budgets.sh`)

## Test plan

<!-- How was this verified? -->
