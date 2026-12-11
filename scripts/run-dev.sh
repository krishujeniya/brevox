#!/usr/bin/env bash
# Local dev launcher for machines using the ~/brevox-sysroot user-space
# sysroot (no root / no system -dev packages). Sets the env the debug
# binary needs: sysroot libs and a writable XDG_RUNTIME_DIR for the
# tray socket (sandboxed shells get a read-only /run/user/1000).
set -euo pipefail
cd "$(dirname "$0")/.."

export LD_LIBRARY_PATH="$HOME/brevox-sysroot/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"

if [ ! -w "${XDG_RUNTIME_DIR:-}" ]; then
    export XDG_RUNTIME_DIR=/tmp/xdg-runtime
    mkdir -p "$XDG_RUNTIME_DIR" && chmod 700 "$XDG_RUNTIME_DIR"
fi

exec src-tauri/target/debug/brevox "$@"
