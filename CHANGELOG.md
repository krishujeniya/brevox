# Changelog

All notable changes to Brevox are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.2] — 2026-12-19

### Added

- Static marketing website under `frontend/` deployed to Cloudflare Pages (`https://brevox.pages.dev`) with strict SHA-256 CSP headers, SEO/OG metadata, `robots.txt`, `sitemap.xml`, and `deploy/wrangler.toml`
- Automated Cloudflare Pages deployment workflow (`.github/workflows/deploy.yml`)

### Changed

- Reorganized the desktop project under `brevox/` (`brevox/app/`, `brevox/src-tauri/`, `brevox/scripts/`, `brevox/skills/brevox/SKILL.md`, `brevox/rust-toolchain.toml`) while keeping GitHub config, docs, website, and assets at repo root
- Updated all CI, release, Dependabot, installer, documentation, and Tauri paths (`frontendDist: "../app/dist"`, `beforeBuildCommand: "npm --prefix brevox/app run build"`)
- Added backward-compatible icon fetch fallback in `brevox/scripts/install.sh` for pre-`v0.1.2` tags
- Upgraded GitHub Actions workflows to Node 24-native majors (`actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7`, `actions/download-artifact@v8`, `cloudflare/wrangler-action@v4`)

## [0.1.1] — 2026-12-19

### Added

- Native Linux ARM64 (`aarch64`) release bundles (`.deb`, `.rpm`, `.AppImage`) built on `ubuntu-24.04-arm` (GLIBC 2.39 baseline)
- Linux `aarch64` asset matching in `scripts/install.sh`
- Optional single-line `fix` hints on `PathReport` and `MicReport` in `brevox --diagnose`
- Brand visuals (`assets/brevox-logo-{dark,light}.png`, `assets/brevox-how-it-works.png`, `assets/brevox-social-preview.png`), `llms.txt`, `skills/brevox/SKILL.md`, and `.github/ISSUE_TEMPLATE/platform_field_report.yml`

### Changed

- Hardened `CI` (`--locked`, `timeout-minutes`, `persist-credentials: false`), `Release` (`MACOSX_DEPLOYMENT_TARGET=12.0`, bundle flattening collision guard), and installers (strict single-match checksum validation)
- Expanded `.github/SECURITY.md` with official distribution channels and code signing policy

## [0.1.0] — 2026-12-19

### Added

- Voice-to-prompt dictation: press hotkey (or click the top-center `B` pill), speak, press again — structured prompt pastes into the focused app
- Live transcription over Gemini Live WebSocket with live status in the pill tooltip & screen-reader region
- Four built-in prompt modes (Architect, CLI Agent, Bug Report, Clean Dictation) + custom modes
- Batch transcription fallback when the live connection drops
- Secret scrubbing: credential-shaped strings masked before cloud processing and paste
- System tray with phase-colored icon, mode submenu, and last-20 history
- Settings: API key management, model pickers, hotkey editor, custom vocabulary, per-app overrides
- First-run wizard: API key → environment health → 20 s test dictation
- CLI: `--toggle`, `--mode`, `--status`, `--diagnose`, `--quit`/`--stop`, `--start-recording`, `--auto-exit`, `--version`, `--help`
- Cross-platform release bundles (`.deb`, `.rpm`, `.AppImage`, macOS `aarch64` & `x64` `.dmg`, Windows `nsis` & `msi`) with `SHA256SUMS.txt`
- One-line installers: `scripts/install.sh` (Linux/macOS, POSIX `sh`) and `scripts/install.ps1` (Windows PowerShell) with SHA-256 verification and uninstall support
- Local helper `scripts/install-linux.sh` for offline Linux packages

### Platforms

- Linux X11 + Wayland (wtype/ydotool paste paths), macOS (Apple Silicon & Intel), Windows (x64)
