# Copilot Instructions — Brevox

Voice-to-prompt desktop daemon: Rust + Tauri v2, BYOK Google Gemini.

## Layout

- `brevox/src-tauri/` — Rust backend (audio, gemini, platform, ipc, modes, storage, ui, daemon)
- `brevox/app/` — vanilla TypeScript + CSS desktop UI (no frameworks, no bundler)
- `brevox/scripts/` — `check-budgets.sh`, `install.sh`, `install.ps1`, `install-linux.sh`
- `brevox/skills/` — agent setup skill (`SKILL.md`)
- `frontend/` — static Cloudflare Pages landing website (`index.html`, `_headers`)
- `deploy/` — `wrangler.toml` Cloudflare Pages config
- `docs/` — user docs + `release-checklist.md` (internal)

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
cd brevox/src-tauri && cargo check --all-targets && cargo test && cargo clippy --all-targets -- -D warnings
npm --prefix brevox/app run build
```
