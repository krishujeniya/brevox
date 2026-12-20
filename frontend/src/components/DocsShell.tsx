import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { DOC_NAV_ITEMS } from "@/lib/site-data";

type DocsShellProps = {
  activeHref: string;
  children: React.ReactNode;
};

export function DocsShell({ activeHref, children }: DocsShellProps) {
  return (
    <>
      <SiteHeader />
      <main
        id="main-content"
        className="studio-grid-light min-h-dvh bg-[var(--bg-light)] pt-24 pb-20 text-[var(--ink-dark)] sm:pt-28 sm:pb-24"
      >
        <div className="mx-auto max-w-[1260px] px-5 sm:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--line-light)] bg-white px-4 py-1.5 text-xs font-medium text-[#050505] transition-colors hover:border-[#050505]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to home</span>
            </Link>

            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted-light)]">
              Brevox Documentation
            </span>
          </div>

          {/* Mobile / Tablet horizontal docs nav */}
          <nav
            aria-label="Documentation navigation"
            className="mb-6 flex gap-2 overflow-x-auto pb-1 lg:hidden"
          >
            {DOC_NAV_ITEMS.map((item) => {
              const active = item.href === activeHref;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                    active
                      ? "border-[#050505] bg-[#050505] text-white"
                      : "border-[var(--line-light)] bg-white text-[var(--ink-muted-light)] hover:border-[#050505] hover:text-[#050505]"
                  }`}
                >
                  {item.shortTitle}
                </Link>
              );
            })}
          </nav>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start">
            {/* Desktop sticky sidebar */}
            <aside className="hidden lg:sticky lg:top-24 lg:block">
              <nav
                aria-label="Documentation sidebar"
                className="rounded-2xl border border-[var(--line-light)] bg-white p-3 shadow-[0_14px_34px_rgba(5,5,5,0.04)]"
              >
                <p className="px-3 pt-1 pb-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--ink-muted-light)]">
                  Guides
                </p>
                <ul className="space-y-1">
                  {DOC_NAV_ITEMS.map((item) => {
                    const active = item.href === activeHref;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          className={`block rounded-xl px-3 py-2 text-[13.5px] font-medium transition-colors ${
                            active
                              ? "bg-[#050505] text-white"
                              : "text-[var(--ink-muted-light)] hover:bg-[var(--bg-light)] hover:text-[#050505]"
                          }`}
                        >
                          {item.title}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </aside>

            <div className="min-w-0">{children}</div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
