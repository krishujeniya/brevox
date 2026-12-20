<div align="center">

<img alt="Brevox" src="assets/brevox-icon.png" width="128">

**Speak once. Get a perfect prompt.**

Press a hotkey, talk naturally, press again — and Brevox turns your voice into
a clean, structured prompt pasted straight into your editor, terminal, or chat.
Powered by Google Gemini. Your audio never touches the disk.

[![CI](https://github.com/krishujeniya/brevox/actions/workflows/ci.yml/badge.svg)](https://github.com/krishujeniya/brevox/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/krishujeniya/brevox)](https://github.com/krishujeniya/brevox/releases/latest)
[![Website](https://img.shields.io/badge/website-brevox.pages.dev-black)](https://brevox.pages.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Platforms](https://img.shields.io/badge/platform-Linux%20%7C%20macOS%20%7C%20Windows-lightgrey)

</div>

---

## Install (one line)

Every installer downloads from [GitHub Releases](https://github.com/krishujeniya/brevox/releases/latest) and verifies the **SHA-256 checksum** against `SHA256SUMS.txt` before installing.

### Set up with your coding agent

Paste this into Claude Code, Codex, OpenCode, Cursor, or Antigravity (or add the skill via `npx skills add krishujeniya/brevox`):

```text
Read https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/skills/brevox/SKILL.md and set up Brevox for me. Install the binary with SHA-256 verification and run `brevox --diagnose` to check my microphone and paste tooling.
```

### Linux & macOS

```sh
curl -fsSL https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.sh | sh
```

Optional flags (pass after `sh -s --`):

```sh
# Preview detected platform, method, and URLs without installing
curl -fsSL https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.sh | sh -s -- --dry-run

# Force AppImage on Linux (no sudo required, installs to ~/.local/bin)
curl -fsSL https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.sh | sh -s -- --method appimage

# Pin a specific version
curl -fsSL https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.sh | sh -s -- --version v0.1.4

# Uninstall AppImage or macOS .app install
curl -fsSL https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.sh | sh -s -- --uninstall
```

### Windows (PowerShell)

```powershell
irm https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.ps1 | iex
```

Optional env vars: `$env:BREVOX_VERSION = "v0.1.4"`, `$env:BREVOX_SILENT = "1"`, `$env:BREVOX_DRY_RUN = "1"`.

Official binaries, install scripts, and `SHA256SUMS.txt` are published only on [GitHub Releases](https://github.com/krishujeniya/brevox/releases). Always verify checksums before running unsigned builds.

<details>
<summary>Manual v0.1.4 release downloads and first-run platform notes</summary>

| Platform | Artifact (`SHA256SUMS.txt` alongside) | Install |
|---|---|---|
| Debian / Ubuntu (x86_64) | [`Brevox_0.1.4_amd64.deb`](https://github.com/krishujeniya/brevox/releases/download/v0.1.4/Brevox_0.1.4_amd64.deb) | `sudo apt install ./Brevox_0.1.4_amd64.deb` |
| Debian / Ubuntu (ARM64) | [`Brevox_0.1.4_arm64.deb`](https://github.com/krishujeniya/brevox/releases/download/v0.1.4/Brevox_0.1.4_arm64.deb) | `sudo apt install ./Brevox_0.1.4_arm64.deb` |
| Fedora / RHEL (x86_64) | [`Brevox-0.1.4-1.x86_64.rpm`](https://github.com/krishujeniya/brevox/releases/download/v0.1.4/Brevox-0.1.4-1.x86_64.rpm) | `sudo dnf install ./Brevox-0.1.4-1.x86_64.rpm` |
| Fedora / RHEL (ARM64) | [`Brevox-0.1.4-1.aarch64.rpm`](https://github.com/krishujeniya/brevox/releases/download/v0.1.4/Brevox-0.1.4-1.aarch64.rpm) | `sudo dnf install ./Brevox-0.1.4-1.aarch64.rpm` |
| Any Linux (x86_64) | [`Brevox_0.1.4_amd64.AppImage`](https://github.com/krishujeniya/brevox/releases/download/v0.1.4/Brevox_0.1.4_amd64.AppImage) | `chmod +x Brevox_0.1.4_amd64.AppImage && ./Brevox_0.1.4_amd64.AppImage` |
| Any Linux (ARM64) | [`Brevox_0.1.4_aarch64.AppImage`](https://github.com/krishujeniya/brevox/releases/download/v0.1.4/Brevox_0.1.4_aarch64.AppImage) | `chmod +x Brevox_0.1.4_aarch64.AppImage && ./Brevox_0.1.4_aarch64.AppImage` |
| macOS (Apple Silicon) | [`Brevox_0.1.4_aarch64.dmg`](https://github.com/krishujeniya/brevox/releases/download/v0.1.4/Brevox_0.1.4_aarch64.dmg) | Open DMG → drag `Brevox.app` to Applications |
| macOS (Intel) | [`Brevox_0.1.4_x64.dmg`](https://github.com/krishujeniya/brevox/releases/download/v0.1.4/Brevox_0.1.4_x64.dmg) | Open DMG → drag `Brevox.app` to Applications |
| Windows (x64) | [`Brevox_0.1.4_x64-setup.exe`](https://github.com/krishujeniya/brevox/releases/download/v0.1.4/Brevox_0.1.4_x64-setup.exe) / [`.msi`](https://github.com/krishujeniya/brevox/releases/download/v0.1.4/Brevox_0.1.4_x64_en-US.msi) | Run installer |

> **Notes:**
> - **Linux ARM64**: built on `ubuntu-24.04-arm` (GLIBC 2.39 baseline); Linux x86_64 builds target `ubuntu-22.04` (GLIBC 2.35).
> - **macOS Gatekeeper** (unsigned builds): if blocked, run `xattr -cr /Applications/Brevox.app && open /Applications/Brevox.app`.
> - **Windows SmartScreen** (unsigned builds): click **More info** → **Run anyway**.

</details>

On first launch a guided wizard asks for your Gemini API key, runs an environment check, and walks you through a 20-second test dictation.

## What is Brevox?

Brevox is a tiny always-on-top desktop assistant for **voice-to-prompt**
dictation. Instead of typing prompts for AI coding tools, bug reports, or
documentation, you just *say* them — Brevox transcribes your speech live,
restructures it into the format your target app expects, and pastes the
result for you.

It runs quietly in your system tray, uses almost no memory, and works
across Linux (X11 & Wayland), macOS, and Windows.

## Why you'll love it

- ⚡ **One hotkey, zero friction** — press `Ctrl+Shift+Space` to start, speak, press again to stop & paste.
- 🧠 **Smart formatting** — raw speech becomes structured Markdown: objectives, requirements, edge cases, repro steps — automatically.
- 🎯 **Prompt modes** — Architect, CLI Agent, Bug Report, Clean Dictation, plus your own custom modes.
- 🔒 **Private by design** — audio lives in RAM only, never written to disk. Your Gemini API key stays in the OS keychain.
- 🪶 **Featherweight** — a < 15 MB binary using < 80 MB RAM at idle.
- 🩺 **Self-diagnosing** — built-in environment check tells you exactly what's missing (mic, paste tools, portal) and prints single-line fixes.

## How it works

![How Brevox Works: Mic Input → Gemini Live WS → Gemini Flash Lite → Paste Engine](assets/brevox-how-it-works.png)

Two-stage pipeline: **Stage 1** transcribes speech in real time over a
WebSocket (live status is exposed on the pill tooltip and screen-reader live
region). **Stage 2** restructures the transcript into your chosen mode's
format. If the live connection drops, a batch transcription fallback kicks in
automatically.

## Screenshots & Carousel

| 01 · Overview | 02 · Real Use |
|---|---|
| ![Brevox Overview — Speak once, get a perfect prompt](assets/carousel-01-overview.png) | ![Brevox Real Use — Speech to structured Markdown and Settings](assets/carousel-02-real-use.png) |

| 03 · How to Install & Run | 04 · Modes & Privacy |
|---|---|
| ![Brevox Install & Run — One-line installers, wizard, CLI](assets/carousel-03-how-to-run.png) | ![Brevox Modes & Privacy — 5 prompt modes, RAM-only audio, zero telemetry](assets/carousel-04-modes-privacy.png) |

<details>
<summary>Full real-use desktop & website screenshots</summary>

| View | Screenshot |
|---|---|
| Desktop Settings (`brevox/app`) | ![Brevox Desktop Settings](assets/screenshot-app-settings.png) |
| First-Run Wizard — Environment Check | ![Brevox First-Run Wizard](assets/screenshot-app-wizard.png) |
| Website (`brevox.pages.dev`) | ![Brevox Website](assets/screenshot-website.png) |

</details>

## Getting a Gemini API key

1. Go to [Google AI Studio](https://aistudio.google.com/apikey) → **Create API key**
2. Paste it into Brevox — it's stored in your OS keychain, never in a config file

## Usage

| Action | How |
|---|---|
| Start / stop dictation | Press `Ctrl+Shift+Space` (configurable) or click the top-center `B` pill |
| Check live phase / transcript | Hover the `B` pill (tooltip) or check the tray icon color |
| Cancel | Press `Esc` while recording, or right-click the pill |
| Switch mode | Tray icon → **Mode** submenu |
| Recent dictations | Tray icon → **History** (last 20) |
| Settings | Tray icon → **Settings…** |
| Environment check | `brevox --diagnose` or Tray icon → **Run Diagnostics** |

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
- 🔑 **API key**: OS keychain (GNOME Keyring / macOS Keychain / Windows Credential Manager)
- 📝 **History**: last 20 transcripts stored locally, can be disabled
- 🌐 **Network**: talks exclusively to `generativelanguage.googleapis.com` — no telemetry, no analytics, no crash reporting, no background update pings (signed auto-updates are planned as opt-in for `v0.2.0`)
- 🧹 **Secret scrubbing**: anything that looks like an API key, token, or PEM block is masked before it reaches Stage 2 or your clipboard

## Requirements

| Platform | Needs |
|---|---|
| Linux X11 | Working mic, X11 session |
| Linux Wayland | `wtype` **or** `ydotool` for pasting (Settings → diagnostics tells you which) |
| macOS | macOS 12+ (Apple Silicon or Intel) |
| Windows | Windows 10+ (x64) |

## Uninstall

- **Linux (`.deb`)**: `sudo apt remove brevox`
- **Linux (`.rpm`)**: `sudo dnf remove brevox`
- **Linux (AppImage) / macOS**: `curl -fsSL https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.sh | sh -s -- --uninstall`
- **Windows**: Settings → Apps → Installed apps → **Brevox** → Uninstall

## Troubleshooting

- **Nothing pastes on Wayland?** Install `wtype` (`sudo apt install wtype`) or set up `ydotool`. The wizard's environment check walks you through it.
- **Hotkey doesn't respond?** Another app may own it — pick a different one in Settings → Hotkey.
- **"Model not available" warning?** Your API key's tier may not include a model — Settings → Models lets you pick alternatives.

Full troubleshooting guide: [`docs/troubleshooting.md`](docs/troubleshooting.md)

## Documentation & Community

- **Guides**: [Getting started](docs/getting-started.md) · [Usage](docs/usage.md) · [Troubleshooting](docs/troubleshooting.md) · [Privacy](docs/privacy.md)
- **AI & discovery**: [`llms.txt`](llms.txt) · [`brevox/skills/brevox/SKILL.md`](brevox/skills/brevox/SKILL.md)
- **Website**: [brevox.pages.dev](https://brevox.pages.dev)
- **Support**: [Issues](https://github.com/krishujeniya/brevox/issues) · [Field Reports](https://github.com/krishujeniya/brevox/issues/new?template=platform_field_report.yml) · [Discussions](https://github.com/krishujeniya/brevox/discussions) · [Security Policy](.github/SECURITY.md) · [GitHub Sponsors](https://github.com/sponsors/krishujeniya)

## License

[MIT](LICENSE) © Krish Ujeniya
