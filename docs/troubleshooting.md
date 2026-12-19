# Troubleshooting

## First stop: diagnostics

Tray icon → **Run Diagnostics**, or:

```bash
brevox --diagnose
```

You get a JSON report covering session type, microphone, paste tools,
uinput, portal, and Gemini reachability — plus human-readable `notes` with
fixes. The wizard and Settings → **Wayland / session health** render the
same data as a table.

## Wayland: nothing pastes

Brevox needs one of these on Wayland:

| Tool | Install | Notes |
|---|---|---|
| `wtype` | `sudo apt install wtype` | virtual-keyboard protocol; works on wlroots (Sway, Hyprland) |
| `ydotool` | `sudo apt install ydotool` + `ydotoold` service | uinput-based; works on GNOME/KDE |

Check which one diagnostics detected. If neither is present, the app still
transcribes — it just can't inject keys; copy the result manually or install
a tool above.

## Hotkey doesn't respond

- Another app may own the combo — rebind in **Settings → Hotkey**.
- On Wayland, global shortcuts depend on the compositor; if registration
  fails at startup a warning is logged (`RUST_LOG=debug brevox`).

## "model … not available" warning

Your API key's tier doesn't include a configured model ID. Open
**Settings → Models** and pick alternatives from the dropdown (populated
from your key's `GET /v1beta/models` list), or clear the field to use
defaults.

## Recording produces garbage / empty transcript

- Wrong mic? Check **Settings → Wayland / session health → Microphone**.
- Very short utterances may yield empty SMART transcripts — try a longer
  phrase.
- Live WS failures fall back to batch automatically; if both fail, check
  the error text in the pill and your network.

## Pill missing or behind windows

- The pill is always-on-top but positioned via work-area math — on some
  wlroots compositors with unusual layer rules it can end up behind a
  fullscreen app. Moving focus or restarting the app usually fixes it.
- If it's truly gone, tray icon → right-click → **Quit Brevox**, then relaunch.

## CLI says "daemon not running"

`--toggle`, `--status`, `--mode` need the GUI daemon up. Launch the app
first (or check it's not crashed — tray icon should be present).

## Running from source

If you built from source on a machine without system WebKitGTK dev
packages, launch with `brevox/scripts/run-dev.sh` — it points the binary at
the user-space sysroot and picks a writable runtime dir for the tray.

## Still stuck?

File an issue with the output of `brevox --diagnose` (it contains no
secrets) at
[github.com/krishujeniya/brevox/issues](https://github.com/krishujeniya/brevox/issues).
