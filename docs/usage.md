# Usage Guide

## The pill

The compact 50×50 px circular `B` overlay at the top-center of your screen is
your quick status indicator and toggle button:

- **Idle** — neutral smoked-glass `B`; click to start dictation.
- **Recording** — active recording color; hover tooltip and screen-reader live
  region expose the active mode and live partial transcript.
- **Processing** — transcript is being structured; result pastes shortly.
- **Error** — error tint; the message appears in the tooltip and tray tooltip.
  Right-click the tray icon → **Run Diagnostics**.

The pill never steals keyboard focus — you can keep typing while it floats.

## Hotkeys

| Action | Default | Notes |
|---|---|---|
| Toggle dictation | `Ctrl+Shift+Space` | Press to start, press again to stop & paste |
| Cancel recording | `Esc` | Active only while recording |

Change the main hotkey in **Settings → Hotkey** (Tauri accelerator syntax,
e.g. `ctrl+shift+d`, `alt+space`).

## Prompt modes

Modes control how Stage 2 restructures your transcript:

- **Architect** — `Objective / Requirements / Edge Cases / Constraints`
  Markdown with backticked identifiers.
- **CLI Agent** — dense imperative prompt, single copy-paste block.
- **Bug Report** — Symptoms, Expected vs Actual, Suspected Files, Repro.
- **Clean Dictation** — skips restructuring entirely; you get the verbatim
  SMART transcript (fastest path).
- **Custom modes** — define name + a prompt suffix describing the output
  format you want. Always uses Stage 2.

Switch via tray → **Mode**, Settings, CLI (`brevox --mode <slug>`), or
per-app overrides.

## Settings reference

- **API Key** — save, test, or clear the Gemini key.
- **Mode** — pick the active mode; manage custom modes below it.
- **Models** — override the three Gemini model IDs (live transcription,
  batch fallback, prompt structuring). Pick from your key's live model list
  or type a custom ID; empty = tested defaults.
- **Hotkey** — rebind the dictation shortcut.
- **Behavior** — auto-paste on/off, clipboard restore after paste, local
  history (last 20).
- **Custom vocabulary** — one term per line; prioritized in transcription
  (names, flags, jargon, `--commands`).
- **Wayland / session health** — session type, mic, paste tools (wtype,
  ydotool, xdotool), uinput, portal status.
- **History** — last 20 transcripts with timestamp + mode.

## Per-app overrides

Some apps need different handling (e.g. a terminal that wants
`Ctrl+Shift+V`). In **Settings → per-app overrides** (config file
`per_app_overrides`), map an app name or window-title substring to `terminal`
or `normal` paste behavior.

## CLI

The `brevox` binary doubles as a CLI when the daemon is running:

```bash
brevox --status        # JSON snapshot of daemon state
brevox --toggle        # start/stop dictation
brevox --mode bug-report
brevox --diagnose      # environment report (works without daemon)
brevox --version
brevox --help
```

## Audio & privacy behavior

- Audio is captured at 16 kHz mono and streamed to Gemini **only while you
  dictate**. It lives in a RAM ring buffer (~18 MB cap) and is freed on stop.
- If the live WebSocket fails, the buffered audio is sent once to the batch
  transcription endpoint — still RAM-only.
- Credential-shaped strings (API keys, tokens, `KEY=value` secrets, PEM
  blocks) are masked locally before Stage 2 and again before paste/history.
