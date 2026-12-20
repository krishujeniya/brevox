"use client";

import { useEffect, useState } from "react";
import { BREVOX_TAG, BREVOX_VERSION } from "./generated-meta";
import {
  INSTALL_TABS,
  LINKS,
  artifactDownloadUrl,
  type InstallTabId,
} from "./site-data";

export type PlatformOs = "linux" | "macos" | "windows" | "other";
export type PlatformArch = "arm64" | "x64";

export type PlatformTarget = {
  os: PlatformOs;
  arch: PlatformArch;
  downloadLabel: string;
  shortLabel: string;
  commandLabel: string;
  artifactFile: string | null;
  downloadUrl: string;
  installTab: InstallTabId;
  oneLineCommand: string;
};

const UNIX_CMD =
  INSTALL_TABS.find((tab) => tab.id === "unix")?.command ??
  "curl -fsSL https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.sh | sh";
const WIN_CMD =
  INSTALL_TABS.find((tab) => tab.id === "windows")?.command ??
  "irm https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.ps1 | iex";

export const DEFAULT_PLATFORM_TARGET: PlatformTarget = {
  os: "other",
  arch: "x64",
  downloadLabel: `Download ${BREVOX_TAG}`,
  shortLabel: `GitHub Release ${BREVOX_TAG}`,
  commandLabel: "Linux & macOS",
  artifactFile: null,
  downloadUrl: LINKS.latestRelease,
  installTab: "unix",
  oneLineCommand: UNIX_CMD,
};

function buildTarget(
  os: PlatformOs,
  arch: PlatformArch | null,
): PlatformTarget {
  if (os === "windows") {
    const file = `Brevox_${BREVOX_VERSION}_x64-setup.exe`;
    return {
      os,
      arch: "x64",
      downloadLabel: "Download for Windows",
      shortLabel: "Windows x64 (.exe)",
      commandLabel: "Windows (PowerShell)",
      artifactFile: file,
      downloadUrl: artifactDownloadUrl(file),
      installTab: "windows",
      oneLineCommand: WIN_CMD,
    };
  }

  // Without client hints we cannot tell Apple Silicon from Intel (or ARM from
  // x86 Linux) — Safari/Firefox expose no arch API. Send users to the release
  // page rather than risk the wrong binary.
  if (os === "macos" && arch === null) {
    return {
      os,
      arch: "arm64",
      downloadLabel: `Download ${BREVOX_TAG}`,
      shortLabel: "macOS — choose Apple Silicon or Intel",
      commandLabel: "macOS & Linux",
      artifactFile: null,
      downloadUrl: LINKS.latestRelease,
      installTab: "unix",
      oneLineCommand: UNIX_CMD,
    };
  }

  if (os === "linux" && arch === null) {
    return {
      os,
      arch: "x64",
      downloadLabel: `Download ${BREVOX_TAG}`,
      shortLabel: "Linux — choose x86_64 or ARM64",
      commandLabel: "Linux & macOS",
      artifactFile: null,
      downloadUrl: LINKS.latestRelease,
      installTab: "unix",
      oneLineCommand: UNIX_CMD,
    };
  }

  if (os === "macos") {
    const isArm = arch === "arm64";
    const file = isArm
      ? `Brevox_${BREVOX_VERSION}_aarch64.dmg`
      : `Brevox_${BREVOX_VERSION}_x64.dmg`;
    return {
      os,
      arch: arch ?? "arm64",
      downloadLabel: "Download for macOS",
      shortLabel: isArm ? "macOS Apple Silicon (.dmg)" : "macOS Intel (.dmg)",
      commandLabel: "macOS & Linux",
      artifactFile: file,
      downloadUrl: artifactDownloadUrl(file),
      installTab: "unix",
      oneLineCommand: UNIX_CMD,
    };
  }

  if (os === "linux") {
    const isArm = arch === "arm64";
    const file = isArm
      ? `Brevox_${BREVOX_VERSION}_aarch64.AppImage`
      : `Brevox_${BREVOX_VERSION}_amd64.AppImage`;
    return {
      os,
      arch: arch ?? "x64",
      downloadLabel: "Download for Linux",
      shortLabel: isArm ? "Linux ARM64 (.AppImage)" : "Linux x86_64 (.AppImage)",
      commandLabel: "Linux & macOS",
      artifactFile: file,
      downloadUrl: artifactDownloadUrl(file),
      installTab: "unix",
      oneLineCommand: UNIX_CMD,
    };
  }

  return DEFAULT_PLATFORM_TARGET;
}

type NavigatorUADataLike = {
  platform?: string;
  getHighEntropyValues?: (hints: string[]) => Promise<{
    architecture?: string;
    platform?: string;
  }>;
};

function detectFromStrings(
  ua: string,
  platform: string,
  hintArch?: string,
): PlatformTarget {
  const combined = `${ua} ${platform}`.toLowerCase();
  const isMobile = /android|iphone|ipad|ipod|mobile/.test(combined);
  if (isMobile) return DEFAULT_PLATFORM_TARGET;

  // Only trust architecture when it came from client hints — UA strings
  // (including navigator.platform) never carry CPU arch for macOS/Linux.
  const archKnown = Boolean(hintArch && hintArch.trim());
  const archRaw = `${hintArch ?? ""} ${combined}`.toLowerCase();
  const hasExplicitArm = /\b(arm64|aarch64|arm)\b/.test(archRaw);

  if (combined.includes("win")) {
    return buildTarget("windows", "x64");
  }
  if (combined.includes("mac")) {
    if (!archKnown) return buildTarget("macos", null);
    // Safari masks Apple Silicon as MacIntel; default to arm64 unless client hints explicitly report x86.
    const isExplicitIntel = /\b(x86|amd64|x86_64|x64)\b/.test(
      (hintArch ?? "").toLowerCase(),
    );
    return buildTarget("macos", isExplicitIntel ? "x64" : "arm64");
  }
  if (combined.includes("linux") || combined.includes("x11")) {
    if (!archKnown) return buildTarget("linux", null);
    const arch: PlatformArch = hasExplicitArm ? "arm64" : "x64";
    return buildTarget("linux", arch);
  }

  return DEFAULT_PLATFORM_TARGET;
}

export function usePlatformTarget(): PlatformTarget {
  const [target, setTarget] = useState<PlatformTarget>(DEFAULT_PLATFORM_TARGET);

  useEffect(() => {
    let active = true;
    const ua = navigator.userAgent || "";
    const navWithHints = navigator as Navigator & {
      userAgentData?: NavigatorUADataLike;
    };
    const uaData = navWithHints.userAgentData;
    const basePlatform = uaData?.platform || navigator.platform || "";

    const applyTarget = (next: PlatformTarget) => {
      if (!active) return;
      setTarget(next);
    };

    if (uaData?.getHighEntropyValues) {
      uaData
        .getHighEntropyValues(["architecture", "platform"])
        .then((hints) => {
          applyTarget(
            detectFromStrings(
              ua,
              hints.platform || basePlatform,
              hints.architecture,
            ),
          );
        })
        .catch(() => {
          applyTarget(detectFromStrings(ua, basePlatform));
        });
    } else {
      const raf = requestAnimationFrame(() => {
        applyTarget(detectFromStrings(ua, basePlatform));
      });
      return () => {
        active = false;
        cancelAnimationFrame(raf);
      };
    }

    return () => {
      active = false;
    };
  }, []);

  return target;
}
