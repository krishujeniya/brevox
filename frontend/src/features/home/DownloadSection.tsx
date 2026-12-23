"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Copy } from "lucide-react";
import { copyTextToClipboard } from "@/lib/clipboard";
import { BREVOX_TAG, BREVOX_VERSION } from "@/lib/generated-meta";
import type { PlatformOs } from "@/lib/platform-download";
import { INSTALL_TABS, LINKS, artifactDownloadUrl } from "@/lib/site-data";
import "./download-section.css";

type DownloadOs = "macos" | "windows" | "linux";

type DownloadButton = {
  label: string;
  file: string;
  primary?: boolean;
};

type DownloadGroup = {
  heading: string;
  buttons: DownloadButton[];
  description?: string;
  disclosureLabel?: string;
  disclosureCommand?: string;
  extraLinks?: Array<{ label: string; file: string }>;
};

const UNIX_CMD =
  INSTALL_TABS.find((tab) => tab.id === "unix")?.command ??
  "curl -fsSL https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.sh | sh";
const WIN_CMD =
  INSTALL_TABS.find((tab) => tab.id === "windows")?.command ??
  "irm https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.ps1 | iex";

const OS_TABS: readonly { id: DownloadOs; label: string }[] = [
  { id: "macos", label: "macOS" },
  { id: "windows", label: "Windows" },
  { id: "linux", label: "Linux" },
];

const OS_GROUPS: Record<DownloadOs, DownloadGroup[]> = {
  macos: [
    {
      heading: "macOS (.dmg)",
      buttons: [
        {
          label: "Download .dmg (Apple Silicon)",
          file: `Brevox_${BREVOX_VERSION}_aarch64.dmg`,
          primary: true,
        },
        {
          label: "Download .dmg (Intel)",
          file: `Brevox_${BREVOX_VERSION}_x64.dmg`,
        },
      ],
      description:
        "Installs Brevox Desktop. Bring your own Gemini API key — stored locally in the macOS Keychain.",
      disclosureLabel: "Or install via terminal",
      disclosureCommand: UNIX_CMD,
      extraLinks: [{ label: "SHA256SUMS.txt", file: "SHA256SUMS.txt" }],
    },
  ],
  windows: [
    {
      heading: "Windows (x64)",
      buttons: [
        {
          label: "Download .exe (x64)",
          file: `Brevox_${BREVOX_VERSION}_x64-setup.exe`,
          primary: true,
        },
        {
          label: "Download .msi (x64)",
          file: `Brevox_${BREVOX_VERSION}_x64_en-US.msi`,
        },
      ],
      description:
        "Installs Brevox Desktop. Bring your own Gemini API key — stored locally in Windows Credential Manager.",
      disclosureLabel: "Or install via PowerShell",
      disclosureCommand: WIN_CMD,
      extraLinks: [{ label: "SHA256SUMS.txt", file: "SHA256SUMS.txt" }],
    },
  ],
  linux: [
    {
      heading: "Debian / Ubuntu (.deb)",
      buttons: [
        {
          label: "Download .deb (x64)",
          file: `Brevox_${BREVOX_VERSION}_amd64.deb`,
          primary: true,
        },
        {
          label: "Download .deb (ARM64)",
          file: `Brevox_${BREVOX_VERSION}_arm64.deb`,
        },
      ],
      description:
        "Installs Brevox Desktop and keeps audio strictly in RAM with zero telemetry.",
      disclosureLabel: "Or install via terminal",
      disclosureCommand: UNIX_CMD,
    },
    {
      heading: "Fedora, Arch, and other Linux (.AppImage)",
      buttons: [
        {
          label: "Download .AppImage (x64)",
          file: `Brevox_${BREVOX_VERSION}_amd64.AppImage`,
        },
        {
          label: "Download .AppImage (ARM64)",
          file: `Brevox_${BREVOX_VERSION}_aarch64.AppImage`,
        },
      ],
      extraLinks: [
        { label: ".rpm (x64)", file: `Brevox-${BREVOX_VERSION}-1.x86_64.rpm` },
        {
          label: ".rpm (ARM64)",
          file: `Brevox-${BREVOX_VERSION}-1.aarch64.rpm`,
        },
        { label: "SHA256SUMS.txt", file: "SHA256SUMS.txt" },
      ],
    },
  ],
};

function OsIcon({ os }: { os: DownloadOs }) {
  if (os === "macos") {
    return (
      <svg
        className="dl-tab-icon"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M16.36 12.76c-.02-2.05 1.67-3.04 1.75-3.09-.95-1.4-2.44-1.59-2.97-1.61-1.26-.13-2.47.74-3.11.74-.64 0-1.64-.72-2.69-.7-1.39.02-2.67.81-3.38 2.05-1.44 2.5-.37 6.2 1.03 8.23.69.99 1.51 2.11 2.59 2.07 1.04-.04 1.43-.67 2.69-.67 1.25 0 1.61.67 2.7.65 1.12-.02 1.82-1.01 2.5-2.01.79-1.15 1.11-2.27 1.13-2.33-.02-.01-2.21-.85-2.24-3.33ZM14.32 6.72c.57-.69.96-1.66.85-2.62-.82.03-1.82.55-2.41 1.24-.53.61-.99 1.59-.87 2.53.92.07 1.86-.47 2.43-1.15Z" />
      </svg>
    );
  }
  if (os === "windows") {
    return (
      <svg
        className="dl-tab-icon"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M3 5.5 10.5 4.4v7.1H3V5.5Zm8.5-1.25L21 2.9v8.6h-9.5V4.25ZM3 12.5h7.5v7.1L3 18.5v-6Zm8.5 0H21v8.6l-9.5-1.35V12.5Z" />
      </svg>
    );
  }
  return (
    <svg
      className="dl-tab-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 8 4 4-4 4" />
      <path d="M12 16h6" />
      <rect x="2.5" y="4" width="19" height="16" rx="3" />
    </svg>
  );
}

function CommandDisclosure({
  label,
  command,
}: {
  label: string;
  command: string;
}) {
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(command);
    setCopied(ok ? "copied" : "failed");
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied("idle"), 1800);
  };

  return (
    <details className="dl-disclosure">
      <summary className="dl-disclosure-summary">
        <ChevronDown className="dl-disclosure-chevron" aria-hidden="true" />
        <span>{label}</span>
      </summary>
      <div className="dl-disclosure-body">
        <code className="dl-disclosure-cmd">{command}</code>
        <button
          type="button"
          className="dl-disclosure-copy"
          onClick={handleCopy}
          aria-label={
            copied === "copied"
              ? "Copied install command"
              : copied === "failed"
                ? "Copy failed"
                : "Copy install command"
          }
        >
          {copied === "copied" ? (
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>
            {copied === "copied"
              ? "Copied"
              : copied === "failed"
                ? "Failed"
                : "Copy"}
          </span>
        </button>
      </div>
    </details>
  );
}

type Props = {
  detectedOs: PlatformOs;
};

export function DownloadSection({ detectedOs }: Props) {
  const [selectedOs, setSelectedOs] = useState<DownloadOs>("linux");
  const userPickedRef = useRef(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Sync initial tab to the detected OS once client hints resolve,
  // unless the user already selected a tab manually.
  useEffect(() => {
    if (userPickedRef.current) return;
    if (
      detectedOs === "macos" ||
      detectedOs === "windows" ||
      detectedOs === "linux"
    ) {
      const raf = requestAnimationFrame(() => {
        if (!userPickedRef.current) {
          setSelectedOs(detectedOs);
        }
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [detectedOs]);

  const selectTab = (os: DownloadOs, focusTab = false) => {
    userPickedRef.current = true;
    setSelectedOs(os);
    const idx = OS_TABS.findIndex((t) => t.id === os);
    const btn = tabRefs.current[idx];
    if (btn) {
      if (focusTab) btn.focus();
      btn.scrollIntoView({
        block: "nearest",
        inline: "nearest",
      });
    }
  };

  const handleTabKeyDown = (
    ev: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    let nextIdx: number | null = null;
    if (ev.key === "ArrowRight") nextIdx = (idx + 1) % OS_TABS.length;
    else if (ev.key === "ArrowLeft")
      nextIdx = (idx - 1 + OS_TABS.length) % OS_TABS.length;
    else if (ev.key === "Home") nextIdx = 0;
    else if (ev.key === "End") nextIdx = OS_TABS.length - 1;
    if (nextIdx === null) return;
    ev.preventDefault();
    selectTab(OS_TABS[nextIdx].id, true);
  };

  return (
    <div className="dl-shell">
      <div className="dl-header">
        <h2 className="dl-heading">Download Brevox</h2>
        <a
          className="dl-prev-btn"
          href={LINKS.releases}
          target="_blank"
          rel="noopener noreferrer"
        >
          View previous releases
        </a>
      </div>

      <div
        className="dl-tabs"
        role="tablist"
        aria-label="Operating system"
      >
        {OS_TABS.map((tab, idx) => {
          const isSelected = selectedOs === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`dl-tab-${tab.id}`}
              className="dl-tab"
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => selectTab(tab.id)}
              onKeyDown={(ev) => handleTabKeyDown(ev, idx)}
            >
              <OsIcon os={tab.id} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="dl-app-row">
        <h3 className="dl-app-title">Brevox App</h3>
        <span className="dl-version-pill">{BREVOX_TAG}</span>
      </div>

      {OS_TABS.map((tab) => {
        const isSelected = selectedOs === tab.id;
        return (
          <div
            key={tab.id}
            role="tabpanel"
            aria-labelledby={`dl-tab-${tab.id}`}
            hidden={!isSelected}
            className="dl-panel"
          >
            <div className="dl-panel-inner">
              {OS_GROUPS[tab.id].map((group) => (
                <section className="dl-group" key={group.heading}>
                  <h4 className="dl-group-title">{group.heading}</h4>
                  <div className="dl-btn-row">
                    {group.buttons.map((btn) => (
                      <a
                        key={btn.file}
                        href={artifactDownloadUrl(btn.file)}
                        rel="noopener noreferrer"
                        className={
                          btn.primary
                            ? "dl-btn dl-btn-primary"
                            : "dl-btn dl-btn-secondary"
                        }
                      >
                        {btn.label}
                      </a>
                    ))}
                  </div>
                  {group.description ? (
                    <p className="dl-group-desc">{group.description}</p>
                  ) : null}
                  {group.disclosureLabel && group.disclosureCommand ? (
                    <CommandDisclosure
                      label={group.disclosureLabel}
                      command={group.disclosureCommand}
                    />
                  ) : null}
                  {group.extraLinks && group.extraLinks.length > 0 ? (
                    <div className="dl-extra-links">
                      {group.extraLinks.map((link) => (
                        <a
                          key={link.file}
                          href={artifactDownloadUrl(link.file)}
                          rel="noopener noreferrer"
                          className="dl-extra-link"
                        >
                          {link.label}
                        </a>
                      ))}
                    </div>
                  ) : null}
                </section>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
