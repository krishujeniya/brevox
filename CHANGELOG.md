# Changelog

All notable changes to Brevox are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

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
