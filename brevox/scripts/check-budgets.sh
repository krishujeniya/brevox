#!/usr/bin/env bash
# Brevox budget gate: release binary must stay under 15 MiB stripped.
# RAM (<80 MiB idle) and hotkey->paste latency are verified on real
# hardware — see docs/release-checklist.md.
set -euo pipefail

BIN="${1:-brevox/src-tauri/target/release/brevox}"
LIMIT_BYTES=$((15 * 1024 * 1024))

if [[ ! -f "$BIN" ]]; then
  echo "check-budgets: binary not found at $BIN" >&2
  echo "  run: cargo build --release (in brevox/src-tauri/) first" >&2
  exit 2
fi

size=$(stat -c%s "$BIN")
size_mib=$(awk "BEGIN {printf \"%.2f\", $size/1048576}")

if (( size > LIMIT_BYTES )); then
  echo "FAIL: $BIN is ${size_mib} MiB — budget is 15 MiB" >&2
  exit 1
fi

echo "PASS: $BIN is ${size_mib} MiB (<= 15 MiB)"
