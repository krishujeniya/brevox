# Getting Started with Brevox

From zero to your first dictated prompt in about five minutes.

## 1. Install

Run the one-line installer (downloads from GitHub Releases and verifies
SHA-256 checksums automatically):

```sh
# Linux & macOS
curl -fsSL https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.sh | sh
```

```powershell
# Windows (PowerShell)
irm https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.ps1 | iex
```

Or download an installer manually from
[Releases](https://github.com/krishujeniya/brevox/releases/latest):

| Platform | Artifact |
|---|---|
| Ubuntu/Debian | `Brevox_*_amd64.deb` (x86_64) / `Brevox_*_arm64.deb` (ARM64) |
| Fedora/RHEL | `Brevox-*.x86_64.rpm` / `Brevox-*.aarch64.rpm` |
| Any Linux | `Brevox_*_amd64.AppImage` (x86_64, GLIBC 2.35+) / `Brevox_*_aarch64.AppImage` (ARM64, GLIBC 2.39+) |
| macOS | `Brevox_*_aarch64.dmg` (Apple Silicon) / `Brevox_*_x64.dmg` (Intel) |
| Windows | `Brevox_*_x64-setup.exe` (NSIS) or `.msi` |

On Linux you can also install a downloaded artifact with
`brevox/scripts/install-linux.sh <artifact>` from a source checkout.

## 2. Add your Gemini API key

The first launch opens the **welcome wizard**:

1. **Welcome** — what Brevox does.
2. **API key** — paste a key from
   [Google AI Studio](https://aistudio.google.com/apikey). It's validated
   live and stored in your OS keychain.
3. **Environment check** — verifies your session type, microphone, paste
   tools, and portal support. Warnings come with fixes.
4. **Test dictation** — a guided 20-second recording that runs the full
   pipeline and pastes the result into the wizard window.
5. **Done** — you're live.

Already have the app installed? Tray icon → **Settings…** does the same.

## 3. Dictate

1. Click into any app (editor, terminal, browser, chat).
2. **Press `Ctrl+Shift+Space`** (or click the top-center `B` pill) and speak.
3. The pill shifts color while recording — hover for live partial text.
4. **Press `Ctrl+Shift+Space` again** (or click the pill) to stop. A few
   seconds later the structured prompt is pasted where your cursor was.

Press `Esc` while recording to cancel. Right-click the pill works too.

## 4. Pick a mode

Tray icon → **Mode**:

- **Architect** — structured Markdown (default)
- **CLI Agent** — terse imperative block for coding agents
- **Bug Report** — symptoms / expected vs actual / repro notes
- **Clean Dictation** — verbatim transcript, no restructuring
- Your own **custom modes** — Settings → Mode → Custom modes

## What's next

- Tune behavior in **Settings**: auto-paste, clipboard restore, history,
  custom vocabulary, per-app paste overrides.
- Change the hotkey under **Settings → Hotkey**.
- See everything Brevox detected under **Settings → Wayland / session health**.
