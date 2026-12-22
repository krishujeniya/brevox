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
            className="rounded border border-[#e5e5e5] bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-[0.84em] [overflow-wrap:anywhere] text-[#050505]"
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
            className="text-[#050505] underline decoration-[#a3a3a3] underline-offset-4 transition-colors hover:decoration-[#050505]"
          >
            {node.label}
          </a>
        ) : (
          <Link
            key={key}
            href={node.href}
            className="text-[#050505] underline decoration-[#a3a3a3] underline-offset-4 transition-colors hover:decoration-[#050505]"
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
  activeHref: string;
};

export function DocRenderer({ doc, activeHref }: DocRendererProps) {
  const currentIdx = DOC_NAV_ITEMS.findIndex((item) => item.href === activeHref);
  const prevDoc = currentIdx > 0 ? DOC_NAV_ITEMS[currentIdx - 1] : null;
  const nextDoc =
    currentIdx >= 0 && currentIdx < DOC_NAV_ITEMS.length - 1
      ? DOC_NAV_ITEMS[currentIdx + 1]
      : null;

  return (
    <DocsShell activeHref={activeHref}>
      <article className="pb-12">
        <h1 className="font-display text-[clamp(2.1rem,4.2vw,3.1rem)] leading-[1.08] font-semibold tracking-[-0.04em] text-[#050505]">
          {doc.title}
        </h1>

        <div className="mt-10 space-y-5 text-[15.5px] leading-[1.78] text-[#262626]">
          {doc.blocks.map((block, bIdx) => {
            const key = `block-${bIdx}`;
            switch (block.kind) {
              case "heading":
                return (
                  <h2
                    key={key}
                    className="doc-reveal mt-12 border-b border-[#e5e5e5] pb-3 font-display text-[1.45rem] leading-[1.25] font-semibold tracking-[-0.03em] text-[#050505]"
                  >
                    {block.text}
                  </h2>
                );
              case "paragraph":
                return (
                  <p key={key} className="min-w-0 [overflow-wrap:anywhere]">
                    {renderInlines(block.inlines, key)}
                  </p>
                );
              case "codeblock": {
                const langLabel = block.lang || "code";
                return (
                  <div
                    key={key}
                    className={`doc-squircle my-6 overflow-hidden rounded-xl border border-[#262626] bg-[#0c0c0c] text-[#f5f5f5] has-[pre:focus-visible]:outline-2 has-[pre:focus-visible]:outline-offset-2 has-[pre:focus-visible]:outline-[#050505]${bIdx > 3 ? " doc-defer" : ""}`}
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#141414] px-4 py-2">
                      <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#a3a3a3]">
                        {block.lang || "text"}
                      </span>
                      <CopyButton
                        text={block.code}
                        ariaLabel={`Copy ${langLabel} snippet`}
                      />
                    </div>
                    <pre
                      role="region"
                      aria-label={`${langLabel} snippet`}
                      tabIndex={0}
                      className="scroll-fade-x overflow-x-auto px-4 py-3.5 font-mono text-[12.5px] leading-[1.7] focus-visible:outline-none"
                    >
                      <code>{block.code}</code>
                    </pre>
                  </div>
                );
              }
              case "list":
                return block.ordered ? (
                  <ol
                    key={key}
                    className="list-decimal space-y-2.5 pl-6 marker:font-mono marker:text-[13px] marker:text-[#525252]"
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
                    className="list-disc space-y-2.5 pl-6 marker:text-[#737373]"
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
                    className={`docs-table-wrap my-6${bIdx > 3 ? " doc-defer" : ""}`}
                    role="region"
                    aria-label={block.headers.join(", ")}
                    tabIndex={0}
                  >
                    <table className="docs-table-responsive w-full min-w-[520px] border-collapse text-left text-[13.5px]">
                      <thead>
                        <tr className="border-b border-[#050505] font-mono text-[11px] uppercase tracking-[0.08em] text-[#525252]">
                          {block.headers.map((header, hIdx) => (
                            <th
                              key={`${key}-h-${hIdx}`}
                              scope="col"
                              className="px-3 py-2.5 font-medium first:pl-0"
                            >
                              {header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e5e5e5]">
                        {block.rows.map((row, rIdx) => (
                          <tr key={`${key}-r-${rIdx}`}>
                            {row.map((cell, cIdx) => (
                              <td
                                key={`${key}-r-${rIdx}-c-${cIdx}`}
                                data-label={block.headers[cIdx] ?? undefined}
                                className={`px-3 py-3 align-top first:pl-0 ${
                                  cIdx === 0 ? "font-medium text-[#050505]" : "text-[#404040]"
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
            className="mt-16 grid grid-cols-1 gap-3 border-t border-[#e5e5e5] pt-8 sm:grid-cols-2"
          >
            {prevDoc ? (
              <Link
                href={prevDoc.href}
                className="flex flex-col items-start gap-1 rounded-xl border border-[#e5e5e5] px-5 py-4 transition-colors hover:border-[#050505] hover:bg-[#f7f7f7]"
              >
                <span className="inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#525252]">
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
                className="flex flex-col items-end gap-1 rounded-xl border border-[#e5e5e5] px-5 py-4 text-right transition-colors hover:border-[#050505] hover:bg-[#f7f7f7]"
              >
                <span className="inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#525252]">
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
