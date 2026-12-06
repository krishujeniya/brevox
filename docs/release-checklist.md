# Brevox Release Checklist

Items that cannot be verified on a headless build box. Complete all before
tagging a release.

## Signing & updates

- [ ] Generate updater keypair: `cargo tauri signer generate -w ~/.tauri/brevox.key`
- [ ] Set repo secrets: `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`
- [ ] Paste the printed **public** key into `src-tauri/tauri.conf.json` → `plugins.updater.pubkey`
- [ ] Confirm the `endpoints` URL matches the real GitHub repo (`OWNER/REPO` → actual)
- [ ] Verify `latest.json` is published by the release workflow and an update is offered end-to-end

## Budgets (measure on real hardware)

- [ ] Idle RSS < 80 MiB (`/usr/bin/time -v brevox` or `ps -o rss=`)
- [ ] Hotkey press → first audio byte < 300 ms (manual stopwatch / `strace -tt`)
- [ ] Release-stop → paste complete < 2 s on a typical utterance
- [ ] `scripts/check-budgets.sh` passes in CI (binary < 15 MiB)

## Audio & transcription

- [ ] Default mic enumerated; 16 kHz mono s16le stream stable for 10 min (no underruns in `RUST_LOG=debug`)
- [ ] Live WS connects with a real key; SMART partials stream to the pill
- [ ] Session rollover at 9 min does not drop the final transcript
- [ ] WS kill mid-utterance → batch fallback produces a transcript (disable network to simulate)
- [ ] Ring buffer caps at ~18.3 MiB; no disk writes (`strace -e trace=openat`)

## Paste matrix (real apps)

- [ ] VS Code / editor: Ctrl+V pastes structured prompt
- [ ] Terminal (kitty/wezterm/gnome-terminal): Ctrl+Shift+V pastes
- [ ] Browser address bar / Slack / Discord: Ctrl+V
- [ ] Clipboard restored ~100 ms after paste when enabled
- [ ] Per-app override in Settings forces terminal paste for a non-terminal app

## Platform sessions

- [ ] X11: xdotool active-window detection picks correct paste shortcut
- [ ] Wayland (Sway/Hyprland): `wtype` path pastes; `--diagnose` reports tools correctly
- [ ] Wayland (GNOME/KDE): `ydotool` fallback works (requires `ydotoold` or uinput perms)
- [ ] Wayland without wtype/ydotool: `--diagnose` prints the install hint, app degrades gracefully
- [ ] macOS: Cmd+V paste; pill never steals focus
- [ ] Windows: NSIS install, shortcut works (untested on this box — verify on Windows runner)

## UI

- [ ] Pill is non-focusable, always-on-top, bottom-center; click toggles, right-click cancels, **Esc cancels while recording** (global shortcut registered only during recording)
- [ ] Pill shows mode badge + animated waveform while recording
- [ ] Tray icon recolors per phase; Mode submenu switches modes (incl. custom); History submenu lists last 20
- [ ] Settings window opens/closes cleanly; history shows last 20 entries
- [ ] Settings: model pickers populated from `GET /v1beta/models`; hotkey editor applies + persists; custom-mode editor add/remove works
- [ ] First-run wizard: welcome → key → env-health → 20 s test dictation → done
- [ ] Startup model validation runs once at boot; invalid model IDs surface as a `brevox://notice` warning, not a crash
- [ ] **Known limitation**: pill positioning uses work-area math, not `gtk-layer-shell` — on wlroots compositors it may not stay above fullscreen/overlay surfaces. A layer-shell backend needs a dedicated Tauri plugin; revisit post-v1.
- [ ] `--toggle`, `--mode`, `--status`, `--diagnose`, `--version`, `--help` all behave per CLI contract

## Models

- [ ] Startup validation (`GET /v1beta/models`) passes for configured model IDs; `brevox://notice` warning appears on failure
- [ ] `gemini-3.5-transcribe-live`, `gemini-3.5-transcribe`, `gemini-3.5-flash-lite` all present in `GET /v1beta/models` for the target API tier — update `src-tauri/src/gemini/mod.rs` constants if Google ships new IDs
