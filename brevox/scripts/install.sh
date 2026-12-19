#!/bin/sh
# Brevox one-line installer for Linux and macOS (POSIX sh).
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.sh | sh
#   curl -fsSL https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.sh | sh -s -- --method appimage
#
# Higher-assurance install: pin a tag URL (e.g. .../v0.1.0/scripts/install.sh)
# or download, inspect, and run: sh install.sh
#
# Options (or env vars BREVOX_VERSION, BREVOX_METHOD, BREVOX_INSTALL_DIR):
#   --version <vX.Y.Z>               Install a specific release tag (default: latest)
#   --method <auto|deb|rpm|appimage> Linux install format (default: auto)
#   --dir <path>                     Install dir for AppImage or macOS .app
#   --uninstall                      Remove a user/AppImage/macOS install
#   --dry-run                        Print resolved target and URLs without modifying system
#   -h, --help                       Show this help message
set -eu

REPO="krishujeniya/brevox"
API_LATEST="https://api.github.com/repos/${REPO}/releases/latest"
WEB_LATEST="https://github.com/${REPO}/releases/latest"
RAW_BASE="https://raw.githubusercontent.com/${REPO}"

VERSION="${BREVOX_VERSION:-}"
METHOD="${BREVOX_METHOD:-auto}"
INSTALL_DIR="${BREVOX_INSTALL_DIR:-}"
DRY_RUN=0
UNINSTALL=0
TMP_DIR=""
MOUNT_DIR=""
STAGE_APP=""
TMP_BIN=""

say() {
  printf '%s\n' "brevox-install: $*"
}

err() {
  printf '%s\n' "brevox-install: error: $*" >&2
  exit 1
}

need_cmd() {
  command -v "$1" >/dev/null 2>&1
}

usage() {
  cat <<'EOF'
Brevox installer (Linux & macOS)

USAGE:
  curl -fsSL https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.sh | sh
  sh install.sh [OPTIONS]

OPTIONS:
  --version <vX.Y.Z>               Install a specific release tag (default: latest)
  --method <auto|deb|rpm|appimage> Linux install method (default: auto)
  --dir <path>                     Install directory (AppImage: ~/.local/bin, macOS: /Applications)
  --uninstall                      Remove Brevox installed via AppImage or macOS .app
  --dry-run                        Show detected platform, method, and URLs only
  -h, --help                       Show this help
EOF
}

cleanup() {
  if [ -n "$MOUNT_DIR" ]; then
    if need_cmd hdiutil; then
      hdiutil detach "$MOUNT_DIR" -quiet >/dev/null 2>&1 \
        || hdiutil detach "$MOUNT_DIR" -force -quiet >/dev/null 2>&1 \
        || true
    fi
    rmdir "$MOUNT_DIR" >/dev/null 2>&1 || true
    MOUNT_DIR=""
  fi
  if [ -n "$STAGE_APP" ] && [ -d "$STAGE_APP" ]; then
    rm -rf "$STAGE_APP"
    STAGE_APP=""
  fi
  if [ -n "$TMP_BIN" ] && [ -f "$TMP_BIN" ]; then
    rm -f "$TMP_BIN"
    TMP_BIN=""
  fi
  if [ -n "$TMP_DIR" ] && [ -d "$TMP_DIR" ]; then
    rm -rf "$TMP_DIR"
    TMP_DIR=""
  fi
}

on_int() {
  cleanup
  exit 130
}

on_term() {
  cleanup
  exit 143
}

trap cleanup EXIT
trap on_int INT
trap on_term TERM

validate_version() {
  v="$1"
  [ -n "$v" ] || err "version tag cannot be empty"
  # Reject newlines and any characters outside [A-Za-z0-9.-] before regex check.
  case "$v" in
    *[!A-Za-z0-9.-]*) err "invalid version tag '$v' (expected e.g. v0.1.0)" ;;
  esac
  if ! printf '%s\n' "$v" | grep -Eq '^v[0-9]+\.[0-9]+\.[0-9]+([.-][A-Za-z0-9]+)*$'; then
    err "invalid version tag '$v' (expected e.g. v0.1.0)"
  fi
}

validate_asset_name() {
  a="$1"
  [ -n "$a" ] || err "empty asset name in SHA256SUMS.txt"
  case "$a" in
    -*|*..*|*/*|*\\*|*[!A-Za-z0-9._-]*)
      err "unsafe asset name '$a' in SHA256SUMS.txt"
      ;;
  esac
}

validate_dir_path() {
  d="$1"
  [ -n "$d" ] || err "--dir cannot be empty"
  # Reject newlines / carriage returns that could break .desktop files or output.
  nl="$(printf '\nx')"
  nl="${nl%x}"
  cr="$(printf '\rx')"
  cr="${cr%x}"
  case "$d" in
    *"$nl"*|*"$cr"*) err "--dir must not contain newline or carriage return characters" ;;
  esac
}

fetch() {
  url="$1"
  out="$2"
  if need_cmd curl; then
    curl -fsSL --proto '=https' --proto-redir '=https' --tlsv1.2 \
      --connect-timeout 15 --max-time 300 -o "$out" "$url"
  elif need_cmd wget; then
    wget -q --https-only --secure-protocol=TLSv1_2 --timeout=30 -O "$out" "$url"
  else
    err "neither curl nor wget is installed"
  fi
}

fetch_stdout() {
  url="$1"
  if need_cmd curl; then
    curl -fsSL --proto '=https' --proto-redir '=https' --tlsv1.2 \
      --connect-timeout 15 --max-time 30 "$url"
  elif need_cmd wget; then
    wget -qO- --https-only --secure-protocol=TLSv1_2 --timeout=30 "$url"
  else
    err "neither curl nor wget is installed"
  fi
}

resolve_latest_version() {
  tag=""
  # 1. Prefer web HEAD redirect (avoids JSON parsing and anonymous API rate limits).
  if need_cmd curl; then
    loc="$(curl -fsSI --proto '=https' --proto-redir '=https' --tlsv1.2 \
      --connect-timeout 15 --max-time 30 "$WEB_LATEST" 2>/dev/null \
      | awk 'tolower($1)=="location:" {val=$2} END {print val}' | tr -d '\r\n' || true)"
    case "$loc" in
      */tag/*) tag="${loc##*/tag/}" ;;
    esac
  fi
  # 2. Fallback: GitHub Releases API (match first top-level "tag_name" occurrence).
  if [ -z "$tag" ]; then
    if json="$(fetch_stdout "$API_LATEST" 2>/dev/null || true)"; then
      tag="$(printf '%s\n' "$json" | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1)"
    fi
  fi
  [ -n "$tag" ] || err "could not determine latest release tag from https://github.com/${REPO}/releases"
  validate_version "$tag"
  printf '%s' "$tag"
}

detect_os() {
  os="$(uname -s)"
  case "$os" in
    Linux) printf 'linux' ;;
    Darwin) printf 'macos' ;;
    *) err "unsupported OS '$os' — Windows users should use brevox/scripts/install.ps1" ;;
  esac
}

detect_arch() {
  arch="$(uname -m)"
  case "$arch" in
    x86_64|amd64) printf 'x86_64' ;;
    aarch64|arm64) printf 'aarch64' ;;
    *) err "unsupported architecture '$arch' — see https://github.com/${REPO}/releases" ;;
  esac
}

run_priv() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  elif need_cmd sudo; then
    sudo "$@"
  else
    err "root privileges or sudo required for '$*'; retry with --method appimage"
  fi
}

choose_linux_method() {
  case "$METHOD" in
    deb|rpm|appimage)
      printf '%s' "$METHOD"
      return
      ;;
    auto)
      if [ "$(id -u)" -eq 0 ] || need_cmd sudo; then
        if need_cmd dpkg && need_cmd apt-get; then
          printf 'deb'
          return
        fi
        if need_cmd rpm && (need_cmd dnf || need_cmd zypper || need_cmd yum); then
          printf 'rpm'
          return
        fi
      fi
      printf 'appimage'
      ;;
    *)
      err "invalid --method '$METHOD' (expected auto, deb, rpm, or appimage)"
      ;;
  esac
}

match_asset_name() {
  sums_file="$1"
  os="$2"
  arch="$3"
  method="$4"
  pattern=""
  case "${os}:${arch}:${method}" in
    linux:x86_64:deb)
      pattern='^[A-Za-z0-9._-]+(_amd64|_x86_64)\.deb$'
      ;;
    linux:x86_64:rpm)
      pattern='^[A-Za-z0-9._-]+(\.x86_64|_x86_64)\.rpm$'
      ;;
    linux:x86_64:appimage)
      pattern='^[A-Za-z0-9._-]+(_amd64|_x86_64)\.AppImage$'
      ;;
    linux:aarch64:deb)
      pattern='^[A-Za-z0-9._-]+(_arm64|_aarch64)\.deb$'
      ;;
    linux:aarch64:rpm)
      pattern='^[A-Za-z0-9._-]+(\.aarch64|_aarch64|\.arm64|_arm64)\.rpm$'
      ;;
    linux:aarch64:appimage)
      pattern='^[A-Za-z0-9._-]+(_aarch64|_arm64)\.AppImage$'
      ;;
    macos:aarch64:*)
      pattern='^[A-Za-z0-9._-]+(_aarch64|_arm64)\.dmg$'
      ;;
    macos:x86_64:*)
      pattern='^[A-Za-z0-9._-]+(_x64|_x86_64)\.dmg$'
      ;;
    *)
      err "no release artifact for ${os} (${arch}, method=${method}) — see https://github.com/${REPO}/releases"
      ;;
  esac
  asset="$(awk '{sub(/\r$/, ""); sub(/^\*/, "", $2); sub(/^\.\//, "", $2); if (NF == 2) print $2}' "$sums_file" | grep -E "$pattern" | head -n 1 || true)"
  [ -n "$asset" ] || err "no matching artifact for ${os}/${arch} (${method}) in release ${VERSION}"
  validate_asset_name "$asset"
  printf '%s' "$asset"
}

sha256_file() {
  file="$1"
  if need_cmd sha256sum; then
    sha256sum "$file" | awk '{print tolower($1)}'
  elif need_cmd shasum; then
    shasum -a 256 "$file" | awk '{print tolower($1)}'
  elif need_cmd openssl; then
    openssl dgst -sha256 "$file" | awk '{print tolower($NF)}'
  else
    err "no SHA-256 tool found (need sha256sum, shasum, or openssl)"
  fi
}

verify_checksum() {
  sums_file="$1"
  asset_name="$2"
  file_path="$3"
  # Pass via ENVIRON to avoid awk -v backslash escape interpretation.
  # Require exactly one matching line so duplicate entries fail closed.
  expected="$(ASSET_NAME="$asset_name" awk '
    {
      sub(/\r$/, "")
      f = $2
      sub(/^\*/, "", f)
      sub(/^\.\//, "", f)
      if (NF == 2 && f == ENVIRON["ASSET_NAME"]) { n++; h = tolower($1) }
    }
    END { if (n != 1) exit 1; print h }
  ' "$sums_file")" || err "missing or duplicate checksum entry for '${asset_name}' in SHA256SUMS.txt"
  case "$expected" in
    *[!0-9a-f]*) err "malformed SHA-256 entry for '${asset_name}' in SHA256SUMS.txt" ;;
  esac
  [ "${#expected}" -eq 64 ] || err "checksum missing or invalid length for '${asset_name}' in SHA256SUMS.txt"
  actual="$(sha256_file "$file_path")"
  if [ "$expected" != "$actual" ]; then
    err "SHA-256 mismatch for ${asset_name} (expected ${expected}, got ${actual})"
  fi
  say "Verified SHA-256 checksum for ${asset_name}"
}

desktop_escape_exec() {
  # Escape per freedesktop Exec quoting rules: \, ", `, $, and double %.
  printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' -e 's/`/\\`/g' -e 's/\$/\\$/g' -e 's/%/%%/g'
}

write_linux_desktop_entry() {
  bin_path="$1"
  data_home="${XDG_DATA_HOME:-$HOME/.local/share}"
  apps_dir="${data_home}/applications"
  icon_dir="${data_home}/icons/hicolor/256x256/apps"
  mkdir -p "$apps_dir" "$icon_dir"
  # Best-effort icon download pinned to the exact release tag; fall back to pre-monorepo path for v0.1.0/v0.1.1.
  if ! fetch "${RAW_BASE}/${VERSION}/brevox/src-tauri/icons/icon-256.png" "${icon_dir}/brevox.png" >/dev/null 2>&1 \
    && ! fetch "${RAW_BASE}/${VERSION}/src-tauri/icons/icon-256.png" "${icon_dir}/brevox.png" >/dev/null 2>&1; then
    rm -f "${icon_dir}/brevox.png"
  fi
  escaped_exec="$(desktop_escape_exec "$bin_path")"
  cat >"${apps_dir}/brevox.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Brevox
Comment=Voice-to-prompt dictation powered by Gemini
Exec="${escaped_exec}"
Icon=brevox
Terminal=false
Categories=Utility;Audio;
StartupWMClass=brevox
EOF
}

warn_wayland_tools() {
  if [ "${XDG_SESSION_TYPE:-}" = "wayland" ]; then
    if ! need_cmd wtype && ! need_cmd ydotool; then
      say "Note: Wayland detected without wtype or ydotool (needed for auto-paste)."
      say "  wlroots (Sway/Hyprland): sudo apt install wtype   (or dnf/pacman equivalent)"
      say "  GNOME/KDE:               install ydotool and enable ydotoold"
    fi
  fi
}

do_uninstall() {
  os="$(detect_os)"
  if [ "$os" = "linux" ]; then
    target_dir="${INSTALL_DIR:-$HOME/.local/bin}"
    data_home="${XDG_DATA_HOME:-$HOME/.local/share}"
    if [ "$DRY_RUN" -eq 1 ]; then
      say "Dry run uninstall:"
      say "  would remove ${target_dir}/brevox"
      say "  would remove ${data_home}/applications/brevox.desktop"
      say "  would remove ${data_home}/icons/hicolor/256x256/apps/brevox.png"
      exit 0
    fi
    removed=0
    for f in \
      "${target_dir}/brevox" \
      "${data_home}/applications/brevox.desktop" \
      "${data_home}/icons/hicolor/256x256/apps/brevox.png"; do
      if [ -f "$f" ]; then
        rm -f "$f"
        say "Removed $f"
        removed=1
      fi
    done
    if [ "$removed" -eq 0 ]; then
      say "No AppImage install found at ${target_dir}/brevox."
      say "If installed via package manager: 'sudo apt remove brevox' or 'sudo dnf remove brevox'."
    fi
  else
    if [ -n "$INSTALL_DIR" ]; then
      candidates="$INSTALL_DIR"
    else
      candidates="/Applications
$HOME/Applications"
    fi
    found=0
    old_ifs="$IFS"
    nl="$(printf '\nx')"
    IFS="${nl%x}"
    for dir in $candidates; do
      IFS="$old_ifs"
      if [ -d "${dir}/Brevox.app" ]; then
        if [ "$DRY_RUN" -eq 1 ]; then
          say "Dry run uninstall: would remove ${dir}/Brevox.app"
          exit 0
        fi
        if [ -w "$dir" ]; then
          rm -rf "${dir}/Brevox.app"
        else
          run_priv rm -rf "${dir}/Brevox.app"
        fi
        say "Removed ${dir}/Brevox.app"
        found=1
        break
      fi
    done
    IFS="$old_ifs"
    if [ "$found" -eq 0 ]; then
      if [ -n "$INSTALL_DIR" ]; then
        say "Brevox.app not found in ${INSTALL_DIR}."
      else
        say "Brevox.app not found in /Applications or ~/Applications."
      fi
    fi
  fi
  exit 0
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --version)
      [ "$#" -ge 2 ] || err "--version requires a value"
      VERSION="$2"
      shift 2
      ;;
    --method)
      [ "$#" -ge 2 ] || err "--method requires a value"
      METHOD="$2"
      shift 2
      ;;
    --dir)
      [ "$#" -ge 2 ] || err "--dir requires a value"
      INSTALL_DIR="$2"
      shift 2
      ;;
    --uninstall)
      UNINSTALL=1
      shift
      ;;
    --dry-run)
      DRY_RUN=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      err "unknown option '$1' (run with --help)"
      ;;
  esac
done

if [ -n "$INSTALL_DIR" ]; then
  validate_dir_path "$INSTALL_DIR"
fi

if [ "$UNINSTALL" -eq 1 ]; then
  do_uninstall
fi

OS="$(detect_os)"
ARCH="$(detect_arch)"
if [ "$OS" = "linux" ]; then
  CHOSEN_METHOD="$(choose_linux_method)"
else
  CHOSEN_METHOD="dmg"
fi

if [ -n "$VERSION" ]; then
  validate_version "$VERSION"
elif [ "$DRY_RUN" -eq 1 ]; then
  VERSION="latest"
else
  VERSION="$(resolve_latest_version)"
fi

if [ "$DRY_RUN" -eq 1 ]; then
  say "Dry run:"
  say "  repo:    ${REPO}"
  say "  version: ${VERSION}"
  say "  os/arch: ${OS}/${ARCH}"
  say "  method:  ${CHOSEN_METHOD}"
  if [ "$VERSION" = "latest" ]; then
    say "  sums:    https://github.com/${REPO}/releases/latest/download/SHA256SUMS.txt"
  else
    say "  sums:    https://github.com/${REPO}/releases/download/${VERSION}/SHA256SUMS.txt"
  fi
  exit 0
fi

RELEASE_BASE="https://github.com/${REPO}/releases/download/${VERSION}"
TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/brevox-install.XXXXXX")"

say "Fetching checksums for Brevox ${VERSION} (${OS}/${ARCH}, ${CHOSEN_METHOD})..."
SUMS_FILE="${TMP_DIR}/SHA256SUMS.txt"
fetch "${RELEASE_BASE}/SHA256SUMS.txt" "$SUMS_FILE" \
  || err "failed to download ${RELEASE_BASE}/SHA256SUMS.txt"

ASSET_NAME="$(match_asset_name "$SUMS_FILE" "$OS" "$ARCH" "$CHOSEN_METHOD")"
ASSET_FILE="${TMP_DIR}/${ASSET_NAME}"
say "Downloading ${ASSET_NAME}..."
fetch "${RELEASE_BASE}/${ASSET_NAME}" "$ASSET_FILE"
verify_checksum "$SUMS_FILE" "$ASSET_NAME" "$ASSET_FILE"

if [ "$OS" = "linux" ]; then
  case "$CHOSEN_METHOD" in
    deb)
      say "Installing ${ASSET_NAME} via dpkg..."
      if ! run_priv dpkg -i "$ASSET_FILE"; then
        run_priv apt-get install -f -y
        dpkg -s brevox >/dev/null 2>&1 \
          || err "brevox package failed to install (try: sudo apt install '${ASSET_FILE}')"
      fi
      ;;
    rpm)
      say "Installing ${ASSET_NAME}..."
      if need_cmd dnf; then
        run_priv dnf install -y "$ASSET_FILE"
      elif need_cmd zypper; then
        run_priv zypper --non-interactive install --allow-unsigned-rpm "$ASSET_FILE"
      elif need_cmd yum; then
        run_priv yum install -y "$ASSET_FILE"
      else
        run_priv rpm -Uvh --replacepkgs "$ASSET_FILE"
      fi
      ;;
    appimage)
      TARGET_DIR="${INSTALL_DIR:-$HOME/.local/bin}"
      mkdir -p "$TARGET_DIR"
      TMP_BIN="$(mktemp "${TARGET_DIR}/.brevox.XXXXXX")"
      if need_cmd install; then
        install -m 0755 "$ASSET_FILE" "$TMP_BIN"
      else
        cp "$ASSET_FILE" "$TMP_BIN"
        chmod 0755 "$TMP_BIN"
      fi
      mv -f "$TMP_BIN" "${TARGET_DIR}/brevox"
      TMP_BIN=""
      write_linux_desktop_entry "${TARGET_DIR}/brevox"
      say "Installed AppImage to ${TARGET_DIR}/brevox"
      case ":${PATH}:" in
        *":${TARGET_DIR}:"*) ;;
        *) say "Add ${TARGET_DIR} to your PATH, e.g.: export PATH=\"${TARGET_DIR}:\$PATH\"" ;;
      esac
      ;;
  esac
  warn_wayland_tools
  say "Done! Launch 'brevox' (or run 'brevox --diagnose' to check your environment)."
else
  if [ -n "$INSTALL_DIR" ]; then
    DEST_DIR="$INSTALL_DIR"
    mkdir -p "$DEST_DIR"
  elif [ -w "/Applications" ]; then
    DEST_DIR="/Applications"
  else
    DEST_DIR="$HOME/Applications"
    mkdir -p "$DEST_DIR"
  fi
  [ -w "$DEST_DIR" ] || err "destination '${DEST_DIR}' is not writable (choose another path with --dir)"
  MOUNT_DIR="$(mktemp -d "${TMPDIR:-/tmp}/brevox-dmg.XXXXXX")"
  say "Mounting ${ASSET_NAME}..."
  hdiutil attach "$ASSET_FILE" -mountpoint "$MOUNT_DIR" -nobrowse -readonly -quiet
  APP_SRC="$(find "$MOUNT_DIR" -maxdepth 1 -name '*.app' -print -quit)"
  [ -n "$APP_SRC" ] || err "no .app bundle found inside ${ASSET_NAME}"
  # Stage before replacing so a failed copy never deletes an existing install.
  STAGE_APP="${DEST_DIR}/.Brevox.app.new.$$"
  rm -rf "$STAGE_APP"
  if need_cmd ditto; then
    ditto "$APP_SRC" "$STAGE_APP"
  else
    cp -R "$APP_SRC" "$STAGE_APP"
  fi
  rm -rf "${DEST_DIR}/Brevox.app"
  mv "$STAGE_APP" "${DEST_DIR}/Brevox.app"
  STAGE_APP=""
  hdiutil detach "$MOUNT_DIR" -quiet >/dev/null 2>&1 \
    || hdiutil detach "$MOUNT_DIR" -force -quiet >/dev/null 2>&1 \
    || true
  rmdir "$MOUNT_DIR" >/dev/null 2>&1 || true
  MOUNT_DIR=""
  say "Installed to ${DEST_DIR}/Brevox.app"
  say "Note: if macOS Gatekeeper blocks the first launch (unsigned build), run:"
  say "  xattr -cr '${DEST_DIR}/Brevox.app' && open '${DEST_DIR}/Brevox.app'"
fi
