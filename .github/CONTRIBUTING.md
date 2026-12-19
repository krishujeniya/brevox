# Contributing to Brevox

Thanks for helping! Brevox is a small, focused codebase — please keep changes
small and on-spec.

## Ground rules

- Audio is **RAM-only** — never write captured audio to disk.
- API key lives in the OS keychain only; never commit secrets or `.env`.
- Network allowlist: `generativelanguage.googleapis.com` only.
- Every Gemini behavior needs a mocked unit test — no live API calls in tests.
- Warnings are errors: `cargo clippy --all-targets -- -D warnings` must pass.
- Frontend is vanilla TypeScript — no frameworks, no bundlers.

## Dev setup

```bash
# Rust toolchain (see brevox/rust-toolchain.toml)
rustup show

# Desktop app UI (brevox/app/)
npm --prefix brevox/app ci
npm --prefix brevox/app run build

# Gates (all must pass)
cd brevox/src-tauri && cargo check --all-targets && cargo test && cargo clippy --all-targets -- -D warnings
```

Linux Tauri deps: `libwebkit2gtk-4.1-dev libgtk-3-dev libsoup-3.0-dev
libjavascriptcoregtk-4.1-dev librsvg2-dev libayatana-appindicator3-dev
libasound2-dev libpulse-dev pkg-config`.

## Workflow

1. Branch from `main` (short-lived), keep commits small.
2. Run the gates above.
3. Open a PR — CI must be green (check ×3 OSes + budgets).
4. Releases are cut by tagging `v*`; the release workflow builds all
   platform bundles and signs them.

See `docs/` for user-facing docs and `docs/release-checklist.md` for the
pre-release hardware checklist.
