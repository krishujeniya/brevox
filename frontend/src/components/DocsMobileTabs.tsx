"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { DOC_NAV_ITEMS } from "@/lib/site-data";

export function DocsMobileTabs({ activeHref }: { activeHref: string }) {
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const activeEl = navRef.current?.querySelector<HTMLAnchorElement>('[aria-current="page"]');
    activeEl?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "auto" });
  }, [activeHref]);

  return (
    <div className="relative border-b border-[#e5e5e5] lg:hidden">
      <nav
        ref={navRef}
        aria-label="Documentation navigation"
        className="flex snap-x snap-proximity gap-5 overflow-x-auto pr-8 pt-4"
      >
        {DOC_NAV_ITEMS.map((item) => {
          const active = item.href === activeHref;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`shrink-0 snap-start whitespace-nowrap border-b-2 pb-3 text-[13.5px] font-medium transition-colors ${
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
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 bottom-px w-8 bg-gradient-to-l from-white to-transparent"
      />
    </div>
  );
}
