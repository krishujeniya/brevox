---
name: brevox
description: Install Brevox on Linux, macOS, or Windows with SHA-256 verification, run `brevox --diagnose` to inspect microphone and Wayland/X11 paste readiness, and guide safe BYOK Gemini API key setup via the OS keychain.
---

# Brevox Setup & Diagnostics

Install the single-binary `brevox` voice-to-prompt daemon (`< 15 MB`, Linux/macOS/Windows), verify environment health with `brevox --diagnose`, and keep all secrets strictly inside the OS keychain.

## 1. Install the binary

Choose the command for the user's operating system:

- **Linux or macOS** (verifies `SHA256SUMS.txt` automatically):
  ```sh
  curl -fsSL https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.sh | sh
  ```
  Pass `--method appimage` (after `sh -s --`) when `sudo` is unavailable on Linux.
- **Windows (PowerShell)**:
  ```powershell
  irm https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.ps1 | iex
  ```

On macOS unsigned builds (`v0.1.0`), if Gatekeeper blocks the first launch:
```sh
xattr -cr /Applications/Brevox.app && open /Applications/Brevox.app
```

## 2. Check environment health

Run the machine-readable diagnostic command (works without the daemon running):

```sh
brevox --diagnose
```

Inspect `paste_path`, `hotkey_path`, `microphone`, `uinput`, `portal`, and `gemini_reachable`. Apply any `fix` command returned in the JSON report (for example, installing `wtype` on wlroots Wayland compositors or enabling `ydotoold` on GNOME/KDE).

## 3. Configure the Gemini API key safely

Never write an API key to a config file, shell history, or repository. Launch `brevox` — the first-run wizard validates the key against `GET /v1beta/models` and stores it in the OS keychain (GNOME Keyring / macOS Keychain / Windows Credential Manager).

## 4. Verify basic CLI operation

```sh
brevox --version
brevox --status     # requires running GUI daemon
brevox --toggle     # start or stop dictation
brevox --mode architect
```

## 5. Privacy & safety invariants

- Audio stays strictly in RAM (~18.3 MiB ring buffer, freed on stop) and never touches disk.
- Outbound network traffic goes exclusively to `generativelanguage.googleapis.com`.
- Local secret scrubbing masks credential-shaped strings before Stage 2 and paste.
