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

  // Fallback edge fades only where CSS scroll-driven animations are unavailable.
  useEffect(() => {
    const el = navRef.current;
    if (!el || CSS.supports("animation-timeline", "scroll()") || !("IntersectionObserver" in window)) {
      return;
    }
    const [first, last] = [el.firstElementChild, el.lastElementChild];
    if (!first || !last) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, intersectionRatio } of entries) {
          el.classList.toggle(
            target === first ? "more-start" : "more-end",
            intersectionRatio < 1,
          );
        }
      },
      { root: el, threshold: 1, rootMargin: "1px" },
    );
    observer.observe(first);
    observer.observe(last);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="border-b border-[#e5e5e5] lg:hidden">
      <nav
        ref={navRef}
        aria-label="Documentation"
        className="scroll-fade-x flex snap-x snap-proximity gap-5 overflow-x-auto pt-4"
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
    </div>
  );
}
