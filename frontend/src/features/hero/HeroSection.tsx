"use client";

import { ArrowUpRight, Download } from "lucide-react";
import { LINKS, VERSION_LABEL } from "@/lib/site-data";
import { useInstallDialog } from "@/features/install/InstallProvider";

export function HeroSection() {
  const { openInstall } = useInstallDialog();

  return (
    <section
      id="overview"
      data-theme="light"
      className="studio-grid-light relative overflow-hidden bg-[var(--bg-light)] pt-28 pb-20 text-[var(--ink-dark)] sm:pt-32 sm:pb-24 lg:pt-36 lg:pb-28"
    >
      {/* Subtle architectural daylight gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_75%_20%,#ffffff_0%,rgba(247,247,247,0.88)_55%,rgba(235,235,235,0.65)_100%)]"
      />

      <div className="relative mx-auto grid max-w-[1280px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-16 lg:px-12">
        <div>
          <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--line-light)] bg-white/90 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted-light)]">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#050505]"
              aria-hidden="true"
            />
            {VERSION_LABEL} · MIT · Tauri v2
          </span>

          <h1 className="font-display text-[clamp(2.5rem,5.6vw,4.75rem)] leading-[1.02] font-semibold tracking-[-0.04em] text-[#050505]">
            Speak once.
            <br />
            Get a perfect prompt.
          </h1>

          <p className="mt-5 max-w-[54ch] text-[clamp(1rem,1.25vw,1.125rem)] leading-[1.6] text-[var(--ink-muted-light)]">
            Voice-to-prompt dictation powered by Google Gemini. Press{" "}
            <kbd className="rounded-md border border-[var(--line-light)] bg-white px-2 py-0.5 font-mono text-[0.85em] text-[#050505]">
              Ctrl+Shift+Space
            </kbd>{" "}
            or click the floating <strong className="font-semibold text-[#050505]">B</strong>{" "}
            pill to capture speech in RAM, format clean Markdown, and paste into
            any focused app.
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            <span className="rounded-full border border-[var(--line-light)] bg-white px-3 py-1.5 font-mono text-xs text-[#050505]">
              &lt; 15 MB binary
            </span>
            <span className="rounded-full border border-[var(--line-light)] bg-white px-3 py-1.5 font-mono text-xs text-[#050505]">
              &lt; 80 MB idle RAM
            </span>
            <span className="rounded-full border border-[var(--line-light)] bg-white px-3 py-1.5 font-mono text-xs text-[#050505]">
              Linux · macOS · Windows
            </span>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => openInstall()}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[#050505] bg-[#050505] px-6 py-3 text-sm font-medium text-white transition-all hover:-translate-y-px hover:opacity-88"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Install Brevox</span>
            </button>
            <a
              href={LINKS.repo}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--line-light)] bg-white/90 px-6 py-3 text-sm font-medium text-[#050505] transition-all hover:-translate-y-px hover:border-[#050505]"
            >
              <span>View Source</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Sculptural monochrome pill + desktop plinth showcase */}
        <div
          aria-hidden="true"
          className="relative flex flex-col items-center justify-center rounded-3xl border border-[var(--line-light)] bg-white/80 px-6 py-12 backdrop-blur-sm sm:px-10 sm:py-16"
        >
          <div className="pointer-events-none absolute inset-x-10 top-6 h-px bg-gradient-to-r from-transparent via-black/10 to-transparent" />

          <div className="mb-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--ink-muted-light)]">
            Always-on-top floating control
          </div>

          <div className="pill-studio-shadow mb-10 inline-flex items-center gap-3.5 rounded-full border border-[#262626] bg-[#050505] py-2.5 pr-5 pl-2.5 text-white">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white font-display text-[15px] font-bold text-[#050505]">
              B
            </span>
            <span className="inline-flex h-4 items-center gap-[3px]">
              <span className="pill-wave-bar h-1.5 w-[2px] rounded-full bg-white" />
              <span className="pill-wave-bar h-3 w-[2px] rounded-full bg-white" />
              <span className="pill-wave-bar h-4 w-[2px] rounded-full bg-white" />
              <span className="pill-wave-bar h-2.5 w-[2px] rounded-full bg-white" />
              <span className="pill-wave-bar h-1.5 w-[2px] rounded-full bg-white" />
            </span>
            <span className="font-mono text-[11px] tracking-[0.04em] text-[#a8a8a8]">
              Ctrl+Shift+Space
            </span>
          </div>

          {/* Machined console plinth */}
          <div className="w-full max-w-[440px]">
            <div className="rounded-2xl border border-[#262626] bg-[#0c0c0c] p-3.5 shadow-[0_24px_40px_-24px_rgba(5,5,5,0.45)]">
              <div className="flex items-center justify-between rounded-xl border border-[#2a2a2a] bg-[#141414] px-5 py-6">
                <div className="flex items-center gap-2">
                  <span className="h-5 w-[2px] rounded-full bg-[#3a3a3a]" />
                  <span className="h-8 w-[2px] rounded-full bg-[#4a4a4a]" />
                  <span className="h-5 w-[2px] rounded-full bg-[#3a3a3a]" />
                </div>
                <div className="relative h-2 w-32 overflow-hidden rounded-full bg-[#262626] sm:w-40">
                  <div className="absolute inset-y-0 left-1/2 w-16 -translate-x-1/2 rounded-full bg-white" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-5 w-[2px] rounded-full bg-[#3a3a3a]" />
                  <span className="h-8 w-[2px] rounded-full bg-[#4a4a4a]" />
                  <span className="h-5 w-[2px] rounded-full bg-[#3a3a3a]" />
                </div>
              </div>
            </div>
            <div className="mx-auto mt-3 h-2.5 w-[92%] rounded-full bg-[#dcdcdc]" />
          </div>

          <div className="mt-8 grid w-full max-w-[440px] grid-cols-3 gap-3 border-t border-[var(--line-light)] pt-5 text-center">
            <div>
              <div className="font-display text-sm font-semibold text-[#050505]">
                0 Disk
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--ink-muted-light)]">
                RAM ring buffer
              </div>
            </div>
            <div>
              <div className="font-display text-sm font-semibold text-[#050505]">
                2-Stage
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--ink-muted-light)]">
                Live WS + Flash
              </div>
            </div>
            <div>
              <div className="font-display text-sm font-semibold text-[#050505]">
                BYOK
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--ink-muted-light)]">
                OS keychain
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
