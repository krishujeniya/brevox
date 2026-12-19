#!/usr/bin/env bash
# Toggle Brevox via Win+R (Openbox W-r):
#   - Stopped  -> launch detached and immediately begin recording
#   - Running  -> toggle (stop + process + paste if recording; start if idle)
#   - --quit   -> gracefully stop the running daemon and remove its socket
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"

if [ ! -w "${XDG_RUNTIME_DIR:-}" ]; then
    export XDG_RUNTIME_DIR=/tmp/xdg-runtime
    mkdir -p "$XDG_RUNTIME_DIR" && chmod 700 "$XDG_RUNTIME_DIR"
fi

# Prevent duplicate cold launches from rapid double-presses.
LOCK_FILE="$XDG_RUNTIME_DIR/brevox-toggle.lock"
exec 9>"$LOCK_FILE"
if ! flock -n 9; then
    exit 0
fi

# Match brevox/scripts/run-dev.sh library order for user-space webkit2gtk sysroot.
export LD_LIBRARY_PATH="/usr/lib/x86_64-linux-gnu:$HOME/brevox-sysroot/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"

if [ -x "$REPO_DIR/src-tauri/target/debug/brevox" ]; then
    BIN="$REPO_DIR/src-tauri/target/debug/brevox"
elif command -v brevox >/dev/null 2>&1; then
    BIN="$(command -v brevox)"
else
    echo "brevox binary not found (run cargo build first)" >&2
    exit 1
fi

if [ "${1:-}" = "--quit" ] || [ "${1:-}" = "--stop" ]; then
    exec "$BIN" --quit
fi

if "$BIN" --status >/dev/null 2>&1; then
    exec "$BIN" --toggle
fi

# Remove any stale socket left after a hard crash before cold launch.
rm -f "$XDG_RUNTIME_DIR/brevox.sock"

STATE_DIR="${XDG_STATE_HOME:-$HOME/.local/state}"
mkdir -p "$STATE_DIR"
LOG_FILE="$STATE_DIR/brevox.log"

EXTRA_ARGS=()
if [ "${1:-}" = "--auto-exit" ]; then
    EXTRA_ARGS+=("--auto-exit")
fi

# Close lock fd in child so flock releases immediately after spawn.
setsid -f "$BIN" --start-recording "${EXTRA_ARGS[@]}" >>"$LOG_FILE" 2>&1 9>&- </dev/null
