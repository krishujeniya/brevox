# Copilot Instructions — Brevox

Voice-to-prompt desktop daemon: Rust + Tauri v2, BYOK Google Gemini.

## Layout

- `src-tauri/` — Rust backend (audio, gemini, platform, ipc, modes, storage, ui, daemon)
- `frontend/` — vanilla TypeScript + CSS (no frameworks, no bundler)
- `docs/` — user docs + `release-checklist.md` (internal)
- `scripts/` — `check-budgets.sh`, `install.sh`, `install.ps1`, `install-linux.sh`

## Hard rules

1. Audio NEVER touches disk — RAM ring buffer only.
2. Network allowlist: ONLY `generativelanguage.googleapis.com`.
3. API key → OS keychain (keyring crate), never plaintext.
4. Gemini behaviors get mocked unit tests — no live API calls in tests.
5. `cargo clippy --all-targets -- -D warnings` must pass; warnings are errors.
6. Secrets in dictated text are scrubbed before Stage 2 and paste.
7. Frontend: no frameworks, no new npm deps without justification.

## Gates

```bash
cd src-tauri && cargo check --all-targets && cargo test && cargo clippy --all-targets -- -D warnings
npm --prefix frontend run build
```
