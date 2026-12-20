import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { DOC_NAV_ITEMS } from "@/lib/site-data";

type DocsShellProps = {
  activeHref: string;
  breadcrumbLabel?: string;
  children: React.ReactNode;
};

export function DocsShell({
  activeHref,
  breadcrumbLabel,
  children,
}: DocsShellProps) {
  const activeItem = DOC_NAV_ITEMS.find((item) => item.href === activeHref);
  const currentLabel = breadcrumbLabel ?? activeItem?.shortTitle ?? "Overview";
  const isOverview = activeHref === "/docs";

  return (
    <div className="min-h-dvh bg-white text-[#050505]">
      <SiteHeader />

      <div className="mx-auto grid max-w-[1380px] grid-cols-1 gap-0 px-5 pt-16 sm:px-8 lg:grid-cols-[228px_minmax(0,1fr)] lg:gap-12 lg:px-12">
        {/* Mobile / Tablet hairline tab navigation */}
        <nav
          aria-label="Documentation navigation"
          className="flex gap-5 overflow-x-auto border-b border-[#e5e5e5] pt-4 lg:hidden"
        >
          {DOC_NAV_ITEMS.map((item) => {
            const active = item.href === activeHref;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 whitespace-nowrap border-b-2 pb-3 text-[13.5px] font-medium transition-colors ${
                  active
                    ? "border-[#050505] text-[#050505]"
                    : "border-transparent text-[#525252] hover:text-[#050505]"
                }`}
              >
                {item.shortTitle}
              </Link>
            );
          })}
        </nav>

        {/* Desktop sticky hairline sidebar */}
        <aside className="hidden lg:sticky lg:top-16 lg:block lg:h-[calc(100dvh-64px)] lg:overflow-y-auto lg:border-r lg:border-[#e5e5e5] lg:py-12 lg:pr-6">
          <nav aria-label="Documentation sidebar">
            <p className="mb-4 px-3 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#525252]">
              Documentation
            </p>
            <ul className="space-y-0.5">
              {DOC_NAV_ITEMS.map((item) => {
                const active = item.href === activeHref;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`block rounded-lg px-3 py-2 text-[13.5px] transition-colors ${
                        active
                          ? "bg-[#f4f4f5] font-semibold text-[#050505]"
                          : "font-normal text-[#525252] hover:bg-[#f7f7f7] hover:text-[#050505]"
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

        {/* Reading column */}
        <main
          id="main-content"
          className="min-w-0 py-10 sm:py-12 lg:py-12"
        >
          <div className="max-w-[760px]">
            <nav
              aria-label="Breadcrumb"
              className="mb-8 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#525252]"
            >
              <Link href="/" className="transition-colors hover:text-[#050505]">
                Brevox
              </Link>
              <span aria-hidden="true">/</span>
              {isOverview ? (
                <span className="text-[#050505]">Docs</span>
              ) : (
                <>
                  <Link href="/docs" className="transition-colors hover:text-[#050505]">
                    Docs
                  </Link>
                  <span aria-hidden="true">/</span>
                  <span className="text-[#050505]">{currentLabel}</span>
                </>
              )}
            </nav>

            {children}
          </div>
        </main>
      </div>

      <SiteFooter />
    </div>
  );
}
