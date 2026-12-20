import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { DocsShell } from "@/components/DocsShell";
import { DOC_NAV_ITEMS, INSTALL_TABS, SITE_URL, VERSION_LABEL } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "Documentation — Brevox",
  description:
    "Complete Brevox documentation: Getting Started, Usage Guide, Troubleshooting, CLI reference, and Privacy & Security architecture.",
  alternates: {
    canonical: "/docs",
  },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/docs`,
    siteName: "Brevox",
    title: "Documentation — Brevox",
    description:
      "Install, configure, troubleshoot, and verify Brevox privacy guarantees directly on brevox.pages.dev.",
    images: [{ url: "/og-image.png", width: 1280, height: 640, alt: "Brevox" }],
  },
};

const QUICK_CLI = [
  { flag: "brevox --diagnose", desc: "JSON environment report (mic, paste tools, Wayland portals)" },
  { flag: "brevox --toggle", desc: "Start or stop active dictation" },
  { flag: "brevox --mode <slug>", desc: "Switch prompt mode (architect, cli-agent, bug-report, clean-dictation)" },
  { flag: "brevox --status", desc: "Print running daemon state as JSON" },
  { flag: "brevox --quit", desc: "Shut down the background daemon" },
] as const;

export default function DocsIndexPage() {
  const unixCommand = INSTALL_TABS.find((t) => t.id === "unix")?.command ?? "";
  const winCommand = INSTALL_TABS.find((t) => t.id === "windows")?.command ?? "";
  const guideCards = DOC_NAV_ITEMS.filter((item) => item.slug !== "overview");

  return (
    <DocsShell activeHref="/docs">
      <div className="space-y-6">
        <section className="rounded-3xl border border-[var(--line-light)] bg-white p-6 shadow-[0_22px_54px_rgba(5,5,5,0.05)] sm:p-10">
          <span className="mb-4 inline-flex items-center rounded-full border border-[var(--line-light)] bg-[var(--bg-light)] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted-light)]">
            {VERSION_LABEL} · Reference
          </span>
          <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.06] font-semibold tracking-[-0.035em] text-[#050505]">
            Documentation
          </h1>
          <p className="mt-4 max-w-2xl text-[15px] leading-[1.7] text-[var(--ink-muted-light)]">
            Everything you need to install Brevox, configure Gemini BYOK in your OS
            keychain, master all five prompt modes, diagnose Wayland/X11 paste tools,
            and inspect our RAM-only privacy architecture.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {guideCards.map((item, idx) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--line-light)] bg-[var(--bg-light)] p-5 transition-colors hover:border-[#050505] hover:bg-white"
              >
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--ink-muted-light)]">
                    / 0{idx + 1}
                  </span>
                  <h2 className="mt-2 font-display text-lg font-semibold tracking-[-0.025em] text-[#050505]">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--ink-muted-light)]">
                    {item.description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#050505]">
                  <span>Read guide</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-[var(--line-light)] bg-white p-6 shadow-[0_22px_54px_rgba(5,5,5,0.05)] sm:p-10">
          <h2 className="font-display text-xl font-semibold tracking-[-0.025em] text-[#050505]">
            Quick Install
          </h2>
          <p className="mt-2 text-[14px] text-[var(--ink-muted-light)]">
            Both installers verify release binaries against <code>SHA256SUMS.txt</code> automatically.
          </p>

          <div className="mt-5 space-y-3">
            <div className="overflow-hidden rounded-2xl border border-[#262626] bg-[#050505] text-[#f5f5f5]">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[var(--ink-muted-dark)]">
                  Linux &amp; macOS (sh)
                </span>
                <CopyButton text={unixCommand} />
              </div>
              <pre className="overflow-x-auto px-4 py-3 font-mono text-[12.5px] leading-relaxed">
                <code>{unixCommand}</code>
              </pre>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#262626] bg-[#050505] text-[#f5f5f5]">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[var(--ink-muted-dark)]">
                  Windows (PowerShell)
                </span>
                <CopyButton text={winCommand} />
              </div>
              <pre className="overflow-x-auto px-4 py-3 font-mono text-[12.5px] leading-relaxed">
                <code>{winCommand}</code>
              </pre>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-[var(--line-light)] bg-white p-6 shadow-[0_22px_54px_rgba(5,5,5,0.05)] sm:p-10">
          <h2 className="font-display text-xl font-semibold tracking-[-0.025em] text-[#050505]">
            CLI Reference
          </h2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-[var(--line-light)]">
            <table className="w-full min-w-[520px] border-collapse text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[var(--line-light)] bg-[var(--bg-light)] font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--ink-muted-light)]">
                  <th className="px-4 py-3 font-medium">Command</th>
                  <th className="px-4 py-3 font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-light)]">
                {QUICK_CLI.map((row) => (
                  <tr key={row.flag} className="bg-white">
                    <td className="px-4 py-3 font-mono text-[12.5px] font-medium text-[#050505]">
                      {row.flag}
                    </td>
                    <td className="px-4 py-3 text-[var(--ink-muted-light)]">{row.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </DocsShell>
  );
}
