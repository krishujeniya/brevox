"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, ChevronDown, Download } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { DirectDownloadLink } from "@/components/DirectDownloadLink";
import { Reveal } from "@/components/Reveal";
import {
  INSTALL_TABS,
  LINKS,
  RELEASE_ARTIFACTS,
  VERSION_LABEL,
  artifactDownloadUrl,
  type InstallTabId,
} from "@/lib/site-data";
import { useInstallDialog } from "./InstallProvider";

export function InstallSection() {
  const { openInstall } = useInstallDialog();
  const [activeTab, setActiveTab] = useState<InstallTabId>("unix");
  const current =
    INSTALL_TABS.find((t) => t.id === activeTab) ?? INSTALL_TABS[0];

  function handleKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex = index;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % INSTALL_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + INSTALL_TABS.length) % INSTALL_TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = INSTALL_TABS.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    const next = INSTALL_TABS[nextIndex];
    setActiveTab(next.id);
    document.getElementById(`inline-tab-${next.id}`)?.focus();
  }

  return (
    <section
      id="install"
      data-theme="light"
      className="studio-grid-light relative border-t border-[var(--line-light)] bg-[var(--bg-light)] py-20 text-[var(--ink-dark)] sm:py-24 lg:py-32"
    >
      <div className="mx-auto max-w-[960px] px-5 sm:px-8">
        <Reveal className="text-center">
          <span className="mb-4 inline-flex items-center rounded-full border border-[var(--line-light)] bg-white px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted-light)]">
            Linux X11/Wayland · macOS 12+ · Windows 10+
          </span>
          <h2 className="font-display text-[clamp(2rem,4vw,3.4rem)] leading-[1.06] font-semibold tracking-[-0.035em] text-[#050505]">
            One hotkey. Sixty seconds to first dictation.
          </h2>
          <p className="mx-auto mt-4 max-w-[60ch] text-[15.5px] leading-[1.65] text-[var(--ink-muted-light)]">
            Every installer verifies SHA-256 against{" "}
            <code className="rounded bg-[#e9e9e9] px-1.5 py-0.5 font-mono text-[0.85em] text-[#050505]">
              SHA256SUMS.txt
            </code>
            . Finish the 20-second guided wizard, or let your coding agent set
            it up automatically.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <DirectDownloadLink className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[#050505] bg-[#050505] px-7 py-3 text-sm font-medium text-white transition-all hover:-translate-y-px hover:opacity-88">
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Download Brevox {VERSION_LABEL}</span>
            </DirectDownloadLink>
            <button
              type="button"
              onClick={() => openInstall(activeTab)}
              className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[var(--line-light)] bg-white px-6 py-3 text-sm font-medium text-[#050505] transition-all hover:-translate-y-px hover:border-[#050505]"
            >
              CLI &amp; All Formats
            </button>
            <a
              href={LINKS.releases}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--line-light)] bg-white px-6 py-3 text-sm font-medium text-[#050505] transition-all hover:-translate-y-px hover:border-[#050505]"
            >
              <span>All Releases</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </Reveal>

        <Reveal className="mt-10 overflow-hidden rounded-2xl border border-[var(--line-light)] bg-white shadow-[0_22px_54px_rgba(5,5,5,0.06)]">
          <div
            role="tablist"
            aria-label="Installation methods"
            className="flex flex-wrap gap-1.5 border-b border-[var(--line-light)] bg-[var(--bg-light)] px-5 py-3.5"
          >
            {INSTALL_TABS.map((tab, idx) => {
              const selected = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  id={`inline-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`inline-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleKeyDown(e, idx)}
                  className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                    selected
                      ? "border-[#050505] bg-[#050505] text-white"
                      : "border-transparent text-[var(--ink-muted-light)] hover:border-[var(--line-light)] hover:text-[#050505]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            id={`inline-panel-${current.id}`}
            role="tabpanel"
            aria-labelledby={`inline-tab-${current.id}`}
            className="p-5 sm:p-6"
          >
            <div className="mb-3.5 flex flex-col justify-between gap-3 rounded-xl bg-[#050505] px-4 py-3.5 text-[#f5f5f5] sm:flex-row sm:items-center">
              <code className="overflow-x-auto whitespace-nowrap font-mono text-[12px] leading-relaxed">
                {current.command}
              </code>
              <CopyButton text={current.command} />
            </div>
            <p className="text-[13px] leading-relaxed text-[var(--ink-muted-light)]">
              {current.note}
            </p>
          </div>
        </Reveal>

        <details className="group mt-5 overflow-hidden rounded-2xl border border-[var(--line-light)] bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-sm font-medium text-[#050505] transition-colors hover:bg-[#fafafa]">
            <span>Manual {VERSION_LABEL} release downloads &amp; checksums</span>
            <ChevronDown
              className="h-4 w-4 text-[var(--ink-muted-light)] transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="overflow-x-auto border-t border-[var(--line-light)]">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--line-light)] bg-[var(--bg-light)] font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-muted-light)]">
                  <th className="px-5 py-3 font-medium">Platform</th>
                  <th className="px-5 py-3 font-medium">Artifact</th>
                  <th className="px-5 py-3 font-medium">Install</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-light)]">
                {RELEASE_ARTIFACTS.map((item) => (
                  <tr key={item.file} className="hover:bg-[#fafafa]">
                    <td className="px-5 py-3 font-medium text-[#050505]">
                      {item.platform}
                    </td>
                    <td className="px-5 py-3 font-mono">
                      <a
                        href={artifactDownloadUrl(item.file)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-4 transition-opacity hover:opacity-70"
                      >
                        {item.file}
                      </a>
                    </td>
                    <td className="px-5 py-3 text-[var(--ink-muted-light)]">
                      {item.install}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>

        <div className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[13px] font-medium text-[var(--ink-muted-light)]">
          <Link
            href={LINKS.gettingStarted}
            className="transition-colors hover:text-[#050505]"
          >
            Getting Started
          </Link>
          <a
            href={LINKS.usage}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-[#050505]"
          >
            Usage
          </a>
          <a
            href={LINKS.troubleshooting}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-[#050505]"
          >
            Troubleshooting
          </a>
          <Link
            href={LINKS.privacy}
            className="transition-colors hover:text-[#050505]"
          >
            Privacy
          </Link>
          <a
            href={LINKS.llms}
            className="transition-colors hover:text-[#050505]"
          >
            llms.txt
          </a>
        </div>
      </div>
    </section>
  );
}
