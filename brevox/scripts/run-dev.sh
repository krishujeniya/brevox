#!/usr/bin/env bash
# Local dev launcher for machines using the ~/brevox-sysroot user-space
# sysroot (no root / no system -dev packages). Sets the env the debug
# binary needs: sysroot libs and a writable XDG_RUNTIME_DIR for the
# tray socket (sandboxed shells get a read-only /run/user/1000).
set -euo pipefail
cd "$(dirname "$0")/.."

# Put host /usr/lib/x86_64-linux-gnu before the user-space sysroot so host
# PipeWire/ALSA plugins match system libasound.so.2 (ALSA_1.2.15), while
# missing libs (e.g. libwebkit2gtk-4.1) still resolve from ~/brevox-sysroot.
export LD_LIBRARY_PATH="/usr/lib/x86_64-linux-gnu:$HOME/brevox-sysroot/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"

if [ ! -w "${XDG_RUNTIME_DIR:-}" ]; then
    export XDG_RUNTIME_DIR=/tmp/xdg-runtime
    mkdir -p "$XDG_RUNTIME_DIR" && chmod 700 "$XDG_RUNTIME_DIR"
fi

exec src-tauri/target/debug/brevox "$@"
