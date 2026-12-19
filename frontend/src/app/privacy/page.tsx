import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { PRIVACY_DOC, type InlineNode } from "@/lib/generated-privacy";
import { LINKS, SITE_URL } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "Privacy & Security — Brevox",
  description:
    "How Brevox handles audio, transcripts, API keys, local secret scrubbing, and its single-host network allowlist (generativelanguage.googleapis.com).",
  alternates: {
    canonical: "/privacy",
  },
  openGraph: {
    type: "article",
    url: `${SITE_URL}/privacy`,
    siteName: "Brevox",
    title: "Privacy & Security — Brevox",
    description:
      "RAM-only audio, OS keychain API key storage, local secret scrubbing, and zero telemetry.",
    images: [{ url: "/og-image.png", width: 1280, height: 640, alt: "Brevox" }],
  },
};

function renderInlines(nodes: InlineNode[], keyPrefix: string) {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (node.kind) {
      case "bold":
        return (
          <strong key={key} className="font-semibold text-[#050505]">
            {node.value}
          </strong>
        );
      case "code":
        return (
          <code
            key={key}
            className="rounded bg-[#eaeaea] px-1.5 py-0.5 font-mono text-[0.86em] text-[#050505]"
          >
            {node.value}
          </code>
        );
      case "link":
        return (
          <a
            key={key}
            href={node.href}
            target={node.href.startsWith("https://") ? "_blank" : undefined}
            rel={node.href.startsWith("https://") ? "noopener noreferrer" : undefined}
            className="underline underline-offset-4 transition-opacity hover:opacity-70"
          >
            {node.label}
          </a>
        );
      default:
        return <span key={key}>{node.value}</span>;
    }
  });
}

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main
        id="main-content"
        className="studio-grid-light min-h-dvh bg-[var(--bg-light)] pt-28 pb-20 text-[var(--ink-dark)] sm:pt-32 sm:pb-24"
      >
        <article className="mx-auto max-w-[820px] px-5 sm:px-8">
          <Link
            href="/"
            className="mb-8 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--line-light)] bg-white px-4 py-1.5 text-xs font-medium text-[#050505] transition-colors hover:border-[#050505]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to overview</span>
          </Link>

          <div className="rounded-3xl border border-[var(--line-light)] bg-white p-7 shadow-[0_22px_54px_rgba(5,5,5,0.05)] sm:p-10">
            <span className="mb-4 inline-flex items-center rounded-full border border-[var(--line-light)] bg-[var(--bg-light)] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted-light)]">
              Synced from docs/privacy.md
            </span>

            <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.06] font-semibold tracking-[-0.035em] text-[#050505]">
              {PRIVACY_DOC.title}
            </h1>

            <div className="mt-8 space-y-6 text-[15px] leading-[1.7] text-[var(--ink-muted-light)]">
              {PRIVACY_DOC.blocks.map((block, bIdx) => {
                const key = `block-${bIdx}`;
                switch (block.kind) {
                  case "heading":
                    return (
                      <h2
                        key={key}
                        className="mt-8 border-t border-[var(--line-light)] pt-6 font-display text-xl font-semibold tracking-[-0.025em] text-[#050505]"
                      >
                        {block.text}
                      </h2>
                    );
                  case "paragraph":
                    return <p key={key}>{renderInlines(block.inlines, key)}</p>;
                  case "list":
                    return (
                      <ul key={key} className="space-y-2.5 pl-5 list-disc marker:text-[#050505]">
                        {block.items.map((item, iIdx) => (
                          <li key={`${key}-${iIdx}`}>
                            {renderInlines(item, `${key}-${iIdx}`)}
                          </li>
                        ))}
                      </ul>
                    );
                  case "table":
                    return (
                      <div
                        key={key}
                        className="overflow-x-auto rounded-2xl border border-[var(--line-light)]"
                      >
                        <table className="w-full min-w-[520px] border-collapse text-left text-[13.5px]">
                          <thead>
                            <tr className="border-b border-[var(--line-light)] bg-[var(--bg-light)] font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--ink-muted-light)]">
                              {block.headers.map((header) => (
                                <th key={header} className="px-4 py-3 font-medium">
                                  {header}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--line-light)]">
                            {block.rows.map((row, rIdx) => (
                              <tr key={`${key}-r-${rIdx}`} className="bg-white">
                                {row.map((cell, cIdx) => (
                                  <td
                                    key={`${key}-r-${rIdx}-c-${cIdx}`}
                                    className={`px-4 py-3 align-top ${
                                      cIdx === 0 ? "font-medium text-[#050505]" : ""
                                    }`}
                                  >
                                    {renderInlines(cell, `${key}-r-${rIdx}-c-${cIdx}`)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                }
              })}
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--line-light)] pt-6 text-[13px] text-[var(--ink-muted-light)]">
              <span>Canonical source maintained in the repository.</span>
              <a
                href={LINKS.privacySource}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#050505] underline underline-offset-4 transition-opacity hover:opacity-70"
              >
                <span>View docs/privacy.md on GitHub</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
