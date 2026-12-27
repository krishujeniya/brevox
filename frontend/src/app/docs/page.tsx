import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "../../components/icons";
import { CopyButton } from "@/components/CopyButton";
import { DocsShell } from "@/components/DocsShell";
import { DOC_NAV_ITEMS, INSTALL_TABS, SITE_URL, VERSION_LABEL } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "Documentation — Brevox",
  description:
    "Complete Brevox documentation: Getting Started, Usage Guide, Troubleshooting, CLI reference, and FAQ.",
  alternates: {
    canonical: "/docs",
  },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/docs`,
    siteName: "Brevox",
    title: "Documentation — Brevox",
    description:
      "Install, configure, and troubleshoot Brevox — from first run to Wayland paste engines.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "Brevox by Krish Ujeniya — Voice-to-Prompt Dictation",
      },
    ],
  },
};

const QUICK_CLI = [
  { flag: "brevox --diagnose", desc: "Print environment diagnostics as JSON (mic, paste tools, Wayland portals)" },
  { flag: "brevox --toggle", desc: "Start or stop active dictation" },
  { flag: "brevox --mode <slug>", desc: "Switch prompt mode (architect, cli-agent, bug-report, clean-dictation)" },
  { flag: "brevox --status", desc: "Print running daemon state as JSON" },
  { flag: "brevox --quit", desc: "Shut down the background daemon" },
] as const;

export default function DocsIndexPage() {
  const unixCommand = INSTALL_TABS.find((t) => t.id === "unix")?.command ?? "";
  const winCommand = INSTALL_TABS.find((t) => t.id === "windows")?.command ?? "";
  const guides = DOC_NAV_ITEMS.filter((item) => item.slug !== "overview");

  return (
    <DocsShell activeHref="/docs">
      <div className="pb-12">
        <header>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#525252]">
            {VERSION_LABEL} · MIT
          </p>
          <h1 className="mt-3 font-display text-[clamp(2.2rem,4.4vw,3.3rem)] leading-[1.06] font-semibold tracking-[-0.045em] text-[#050505]">
            Documentation
          </h1>
          <p className="mt-4 max-w-[60ch] text-[16px] leading-[1.7] text-[#404040]">
            Install Brevox with SHA-256 verification, store your Gemini API key in the
            OS keychain, configure prompt modes, and diagnose paste tools.
          </p>
        </header>

        {/* Hairline guide list (AGYOS editorial row pattern) */}
        <section aria-label="Guides" className="mt-12 border-t border-[#e5e5e5]">
          {guides.map((item, idx) => (
            <Link
              key={item.href}
              href={item.href}
              className="doc-reveal group grid min-w-0 grid-cols-[28px_minmax(0,1fr)_18px] items-baseline gap-3 border-b border-[#e5e5e5] py-5 transition-colors hover:bg-[#f7f7f7] sm:grid-cols-[44px_200px_minmax(0,1fr)_20px] sm:items-center sm:gap-4 sm:px-2 sm:py-6"
            >
              <span className="font-mono text-[11px] text-[#525252]">
                0{idx + 1}
              </span>
              <span className="min-w-0 font-display text-[1.1rem] font-semibold tracking-[-0.025em] text-[#050505] sm:text-[1.15rem]">
                {item.title}
              </span>
              <span className="col-start-2 min-w-0 text-[13.5px] leading-relaxed text-[#525252] sm:col-start-auto">
                {item.description}
              </span>
              <ArrowRight
                className="col-start-3 row-start-1 h-4 w-4 justify-self-end text-[#525252] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#050505] sm:col-start-auto sm:row-start-auto"
                aria-hidden="true"
              />
            </Link>
          ))}
        </section>

        {/* Quick Install */}
        <section className="mt-14">
          <h2 className="border-b border-[#e5e5e5] pb-3 font-display text-[1.45rem] font-semibold tracking-[-0.03em] text-[#050505]">
            Quick Install
          </h2>
          <p className="mt-4 text-[14.5px] leading-[1.65] text-[#404040]">
            Both installers verify downloaded binaries against{" "}
            <code className="rounded border border-[#e5e5e5] bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-[0.84em] text-[#050505]">
              SHA256SUMS.txt
            </code>{" "}
            automatically.
          </p>

          <div className="mt-5 space-y-4">
            <div className="overflow-hidden rounded-xl border border-[#262626] bg-[#0c0c0c] text-[#f5f5f5] has-[pre:focus-visible]:outline-2 has-[pre:focus-visible]:outline-offset-2 has-[pre:focus-visible]:outline-[#050505]">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#141414] px-4 py-2">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#a3a3a3]">
                  Linux &amp; macOS (sh)
                </span>
                <CopyButton
                  text={unixCommand}
                  ariaLabel="Copy Linux and macOS install command"
                />
              </div>
              <pre
                role="region"
                aria-label="Linux and macOS install command"
                tabIndex={0}
                className="scroll-fade-x overflow-x-auto px-4 py-3.5 font-mono text-[12.5px] leading-[1.6] focus-visible:outline-none"
              >
                <code>{unixCommand}</code>
              </pre>
            </div>

            <div className="overflow-hidden rounded-xl border border-[#262626] bg-[#0c0c0c] text-[#f5f5f5] has-[pre:focus-visible]:outline-2 has-[pre:focus-visible]:outline-offset-2 has-[pre:focus-visible]:outline-[#050505]">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#141414] px-4 py-2">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#a3a3a3]">
                  Windows (PowerShell)
                </span>
                <CopyButton
                  text={winCommand}
                  ariaLabel="Copy Windows install command"
                />
              </div>
              <pre
                role="region"
                aria-label="Windows install command"
                tabIndex={0}
                className="scroll-fade-x overflow-x-auto px-4 py-3.5 font-mono text-[12.5px] leading-[1.6] focus-visible:outline-none"
              >
                <code>{winCommand}</code>
              </pre>
            </div>
          </div>
        </section>

        {/* CLI Reference */}
        <section className="mt-14">
          <h2 className="border-b border-[#e5e5e5] pb-3 font-display text-[1.45rem] font-semibold tracking-[-0.03em] text-[#050505]">
            CLI Reference
          </h2>
          <div
            className="docs-table-wrap mt-4"
            role="region"
            aria-label="CLI reference"
            tabIndex={0}
          >
            <table className="docs-table-responsive w-full min-w-[500px] border-collapse text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[#050505] font-mono text-[11px] uppercase tracking-[0.08em] text-[#525252]">
                  <th scope="col" className="py-2.5 pr-4 font-medium">Command</th>
                  <th scope="col" className="py-2.5 font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e5e5]">
                {QUICK_CLI.map((row) => (
                  <tr key={row.flag}>
                    <td
                      data-label="Command"
                      className="py-3 pr-4 font-mono text-[12.5px] font-medium whitespace-nowrap text-[#050505]"
                    >
                      {row.flag}
                    </td>
                    <td data-label="Description" className="py-3 text-[#404040]">
                      {row.desc}
                    </td>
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
