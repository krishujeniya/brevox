#!/usr/bin/env bash
# Install Brevox on Linux from a local release artifact.
# For the remote one-line installer, see brevox/scripts/install.sh.
# Usage: ./install-linux.sh <path-to-.deb|.rpm|AppImage>
set -euo pipefail

ARTIFACT="${1:?usage: install-linux.sh <artifact>}"

case "$ARTIFACT" in
  *.deb)
    if command -v sudo >/dev/null 2>&1; then
      sudo dpkg -i "$ARTIFACT" || sudo apt-get install -f -y
    else
      echo "no sudo — extract manually: dpkg -x $ARTIFACT ~/brevox-deb" >&2
      exit 1
    fi
    ;;
  *.rpm)
    if command -v sudo >/dev/null 2>&1 && command -v rpm >/dev/null 2>&1; then
      sudo rpm -i "$ARTIFACT"
    else
      echo "rpm install needs sudo + rpm; on Debian-based systems use the .deb" >&2
      exit 1
    fi
    ;;
  *.AppImage)
    chmod +x "$ARTIFACT"
    mkdir -p "$HOME/.local/bin"
    cp "$ARTIFACT" "$HOME/.local/bin/brevox"
    echo "Installed to ~/.local/bin/brevox — ensure ~/.local/bin is on PATH"
    ;;
  *)
    echo "unsupported artifact: $ARTIFACT (.deb, .rpm, or .AppImage)" >&2
    exit 1
    ;;
esac

echo "Done. Run 'brevox' to start; 'brevox --diagnose' checks your environment."
