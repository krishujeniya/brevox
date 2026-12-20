import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { DocsShell } from "@/components/DocsShell";
import type { DocContent, InlineNode } from "@/lib/doc-types";
import { DOC_NAV_ITEMS } from "@/lib/site-data";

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
      case "link": {
        const isExternal = node.href.startsWith("https://");
        return isExternal ? (
          <a
            key={key}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4 transition-opacity hover:opacity-70"
          >
            {node.label}
          </a>
        ) : (
          <Link
            key={key}
            href={node.href}
            className="underline underline-offset-4 transition-opacity hover:opacity-70"
          >
            {node.label}
          </Link>
        );
      }
      default:
        return <span key={key}>{node.value}</span>;
    }
  });
}

type DocRendererProps = {
  doc: DocContent;
  sectionLabel: string;
  activeHref: string;
};

export function DocRenderer({ doc, sectionLabel, activeHref }: DocRendererProps) {
  const currentIdx = DOC_NAV_ITEMS.findIndex((item) => item.href === activeHref);
  const prevDoc = currentIdx > 0 ? DOC_NAV_ITEMS[currentIdx - 1] : null;
  const nextDoc =
    currentIdx >= 0 && currentIdx < DOC_NAV_ITEMS.length - 1
      ? DOC_NAV_ITEMS[currentIdx + 1]
      : null;

  return (
    <DocsShell activeHref={activeHref}>
      <article className="rounded-3xl border border-[var(--line-light)] bg-white p-6 shadow-[0_22px_54px_rgba(5,5,5,0.05)] sm:p-10">
        <span className="mb-4 inline-flex items-center rounded-full border border-[var(--line-light)] bg-[var(--bg-light)] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted-light)]">
          {sectionLabel}
        </span>

        <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.06] font-semibold tracking-[-0.035em] text-[#050505]">
          {doc.title}
        </h1>

        <div className="mt-8 space-y-6 text-[15px] leading-[1.7] text-[var(--ink-muted-light)]">
          {doc.blocks.map((block, bIdx) => {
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
              case "codeblock":
                return (
                  <div
                    key={key}
                    className="overflow-hidden rounded-2xl border border-[#262626] bg-[#050505] text-[#f5f5f5]"
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
                      <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[var(--ink-muted-dark)]">
                        {block.lang || "text"}
                      </span>
                      <CopyButton text={block.code} />
                    </div>
                    <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[12.5px] leading-relaxed">
                      <code>{block.code}</code>
                    </pre>
                  </div>
                );
              case "list":
                return block.ordered ? (
                  <ol
                    key={key}
                    className="list-decimal space-y-2.5 pl-5 marker:font-mono marker:text-[13px] marker:text-[#050505]"
                  >
                    {block.items.map((item, iIdx) => (
                      <li key={`${key}-${iIdx}`}>
                        {renderInlines(item, `${key}-${iIdx}`)}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <ul
                    key={key}
                    className="list-disc space-y-2.5 pl-5 marker:text-[#050505]"
                  >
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

        {(prevDoc || nextDoc) && (
          <nav
            aria-label="Previous and next documentation pages"
            className="mt-10 grid grid-cols-1 gap-3 border-t border-[var(--line-light)] pt-6 sm:grid-cols-2"
          >
            {prevDoc ? (
              <Link
                href={prevDoc.href}
                className="group flex flex-col items-start gap-1 rounded-2xl border border-[var(--line-light)] bg-[var(--bg-light)] p-4 transition-colors hover:border-[#050505]"
              >
                <span className="inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[var(--ink-muted-light)]">
                  <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                  Previous
                </span>
                <span className="font-display text-[15px] font-semibold text-[#050505]">
                  {prevDoc.title}
                </span>
              </Link>
            ) : (
              <div />
            )}

            {nextDoc ? (
              <Link
                href={nextDoc.href}
                className="group flex flex-col items-end gap-1 rounded-2xl border border-[var(--line-light)] bg-[var(--bg-light)] p-4 text-right transition-colors hover:border-[#050505]"
              >
                <span className="inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[var(--ink-muted-light)]">
                  Next
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </span>
                <span className="font-display text-[15px] font-semibold text-[#050505]">
                  {nextDoc.title}
                </span>
              </Link>
            ) : (
              <div />
            )}
          </nav>
        )}
      </article>
    </DocsShell>
  );
}
