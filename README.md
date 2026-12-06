<div align="center">

# 🎙️ Brevox

**Speak once. Get a perfect prompt.**

Hold a hotkey, talk naturally, and Brevox turns your voice into a clean,
structured prompt — pasted straight into your editor, terminal, or chat.
Powered by Google Gemini. Your audio never touches the disk.

[![CI](https://github.com/krishujeniya/brevox/actions/workflows/ci.yml/badge.svg)](https://github.com/krishujeniya/brevox/actions/workflows/ci.yml)
[![Release](https://github.com/krishujeniya/brevox/actions/workflows/release.yml/badge.svg)](https://github.com/krishujeniya/brevox/releases)

</div>

---

## What is Brevox?

Brevox is a tiny always-on-top desktop assistant for **voice-to-prompt**
dictation. Instead of typing prompts for AI coding tools, bug reports, or
documentation, you just *say* them — Brevox transcribes your speech live,
restructures it into the format your target app expects, and pastes the
result for you.

It runs quietly in your system tray, uses almost no memory, and works
across Linux (X11 & Wayland), macOS, and Windows.

## Why you'll love it

- ⚡ **One hotkey, zero friction** — hold `Ctrl+Shift+Space`, speak, release. Done.
- 🧠 **Smart formatting** — raw speech becomes structured Markdown: objectives, requirements, edge cases, repro steps — automatically.
- 🎯 **Prompt modes** — Architect, CLI Agent, Bug Report, Clean Dictation, plus your own custom modes.
- 🔒 **Private by design** — audio lives in RAM only, never written to disk. Your Gemini API key stays in the OS keychain.
- 🪶 **Featherweight** — a ~15 MB binary using < 80 MB RAM at idle.
- 🩺 **Self-diagnosing** — built-in environment check tells you exactly what's missing (mic, paste tools, portal) and how to fix it.

## How it works

```
🎤 You speak ──► ☁️ Gemini Live (speech → text, live partials)
                     │
                     ▼
              🧩 Gemini Flash (text → structured prompt)
                     │
                     ▼
              📋 Paste engine ──► into your focused app
```

Two-stage pipeline: **Stage 1** transcribes speech in real time over a
WebSocket (you see live partials in the pill). **Stage 2** restructures the
transcript into your chosen mode's format. If the live connection drops,
a batch transcription fallback kicks in automatically.

## Install

### Linux

Download the `.deb`, `.rpm`, or AppImage from
[Releases](https://github.com/krishujeniya/brevox/releases), then:

```bash
# Debian/Ubuntu
sudo dpkg -i brevox_*.deb

# Or AppImage (no install needed)
chmod +x Brevox_*.AppImage && ./Brevox_*.AppImage
```

The first launch opens a guided wizard: paste your Gemini API key, run an
environment check, and do a 20-second test dictation.

### macOS / Windows

DMG and NSIS installers are attached to each release.

## Getting a Gemini API key

1. Go to [Google AI Studio](https://aistudio.google.com) → **Get API key**
2. Create a key (free tier is plenty for dictation)
3. Paste it into Brevox — it's stored in your OS keychain, never in a file

## Usage

| Action | How |
|---|---|
| Start dictation | Hold `Ctrl+Shift+Space` (configurable) |
| See live transcript | Watch the pill at the bottom of your screen |
| Cancel | Press `Esc` or right-click the pill |
| Stop & paste | Release the hotkey |
| Switch mode | Tray icon → **Mode** submenu |
| Recent dictations | Tray icon → **History** (last 20) |
| Settings | Tray icon → **Settings…** |

### Prompt modes

| Mode | Output style |
|---|---|
| **Architect** | Markdown with Objective, Requirements, Edge Cases, Constraints |
| **CLI Agent** | Dense imperative prompt, one copy-paste block |
| **Bug Report** | Symptoms, Expected vs Actual, Suspected Files, Repro Notes |
| **Clean Dictation** | Verbatim transcript, no restructuring |
| **Custom** | Your own name + formatting instructions |

## Privacy

- 🎙️ **Audio**: processed in RAM only — never written to disk, never logged
- 🔑 **API key**: OS keychain (GNOME Keyring / Keychain / Credential Manager)
- 📝 **History**: last 20 transcripts stored locally, can be disabled
- 🌐 **Network**: talks only to `generativelanguage.googleapis.com` — no telemetry, no analytics, no crash reporting
- 🧹 **Secret scrubbing**: anything that looks like an API key, token, or PEM block is masked before it reaches the cloud or your clipboard

## Requirements

| Platform | Needs |
|---|---|
| Linux X11 | working mic, X11 session |
| Linux Wayland | `wtype` **or** `ydotool` for pasting (Settings → diagnostics tells you which) |
| macOS | macOS 12+ |
| Windows | Windows 10+ |

## Troubleshooting

- **Nothing pastes on Wayland?** Install `wtype` (`sudo apt install wtype`) or set up `ydotool`. The wizard's environment check walks you through it.
- **Hotkey doesn't respond?** Another app may own it — pick a different one in Settings → Hotkey.
- **"Model not available" warning?** Your API key's tier may not include a model — Settings → Models lets you pick alternatives.

Full troubleshooting guide: [`docs/troubleshooting.md`](docs/troubleshooting.md)

## Documentation

- [Getting started](docs/getting-started.md) — install to first dictation
- [Usage guide](docs/usage.md) — modes, settings, CLI, per-app overrides
- [Troubleshooting](docs/troubleshooting.md) — common issues & fixes
- [Privacy & security](docs/privacy.md) — exactly what leaves your machine

## Support

- 🐛 Bugs & feature requests → [Issues](https://github.com/krishujeniya/brevox/issues)
- 💬 Questions → [Discussions](https://github.com/krishujeniya/brevox/discussions)
- ❤️ Support the project → [GitHub Sponsors](https://github.com/sponsors/krishujeniya)

## License

[MIT](LICENSE) © Krish Ujeniya
