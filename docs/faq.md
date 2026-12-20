# Frequently Asked Questions

Short answers to the questions developers ask most about Brevox.

## What is Brevox?

Brevox is a voice-to-prompt desktop daemon. Press a hotkey, speak naturally, press again — Brevox transcribes your speech in real time, structures it into a prompt for your active mode, scrubs credential-shaped strings, and pastes the result into whatever app has focus.

## How much does Brevox cost?

Brevox itself is free and MIT licensed. The only cost is your own Google Gemini API usage, billed by Google under your key's quota. Brevox adds no subscription, telemetry, or analytics of its own.

## Which platforms are supported?

Linux (X11 and Wayland), macOS 12+ (Apple Silicon and Intel), and Windows 10+ (x64). See the [Getting Started](/docs/getting-started) guide for installer commands per platform.

## Does my audio ever touch disk?

No. Audio is captured as 16 kHz PCM into a RAM ring buffer capped at ~18.3 MiB and freed the moment you stop recording. It is never written to disk and never logged. See [Privacy & Security](/docs/privacy) for the full data-flow breakdown.

## Where is my Gemini API key stored?

In your OS keychain — GNOME Keyring on Linux, macOS Keychain on macOS, or Windows Credential Manager on Windows. It is never stored in plaintext config files and never sent anywhere except `generativelanguage.googleapis.com`.

## Why do I need wtype or ydotool on Wayland?

Wayland has no universal synthetic-input API, so Brevox pastes via `wtype` or `ydotool` (or the XWayland fallback). The [Troubleshooting](/docs/troubleshooting) guide covers installation per compositor, and `brevox --diagnose` reports which paste engines are available on your system.

## What prompt modes are available?

Five built-in modes — Architect, CLI Agent, Bug Report, Clean Dictation, and Custom — switchable from the system tray or `brevox --mode <slug>`. See the [Usage Guide](/docs/usage) for what each mode produces.

## Can I use Brevox without an API key?

No. Brevox is bring-your-own-key (BYOK): transcription and structuring run on Google's Gemini models under your own key and quota. A free key from [Google AI Studio](https://aistudio.google.com/apikey) is enough to start.

## How do I uninstall Brevox?

Package installs (`.deb`, `.rpm`, `.msi`, NSIS) uninstall through your system package manager or Apps settings. AppImage installs are removed by deleting the file. Your API key remains in the OS keychain until you remove it there.

## Where do I report bugs or request features?

Open an issue at [github.com/krishujeniya/brevox/issues](https://github.com/krishujeniya/brevox/issues). Include the output of `brevox --diagnose` — it prints a JSON environment report that covers mic, paste tools, and portal status.
