# Changelog

All notable changes to Brevox are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] — 2026-12-06

### Added

- Voice-to-prompt dictation: hold hotkey, speak, release — structured prompt pastes into the focused app
- Live transcription with real-time partials in the pill overlay
- Four built-in prompt modes (Architect, CLI Agent, Bug Report, Clean Dictation) + custom modes
- Batch transcription fallback when the live connection drops
- Secret scrubbing: credential-shaped strings masked before cloud processing and paste
- System tray with phase-colored icon, mode submenu, and last-20 history
- Settings: API key management, model pickers, hotkey editor, custom vocabulary, per-app overrides
- First-run wizard: API key → environment health → 20 s test dictation
- CLI: `--toggle`, `--mode`, `--status`, `--diagnose`, `--version`, `--help`
- Auto-updater, installers (deb/rpm/AppImage/dmg/nsis/msi), `install-linux.sh`

### Platforms

- Linux X11 + Wayland (wtype/ydotool paste paths), macOS, Windows
