"use client";

import { useEffect, useState } from "react";
import { NAV_SECTIONS } from "@/lib/site-data";

export function SceneRail() {
  const [activeId, setActiveId] = useState<string>(NAV_SECTIONS[0].id);
  const [isDark, setIsDark] = useState(false);
  const [footerCovered, setFooterCovered] = useState(false);

  useEffect(() => {
    const sections = NAV_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    const footer = document.getElementById("site-footer");

    const update = () => {
      const midY = window.innerHeight * 0.45;
      let nextId: string = NAV_SECTIONS[0].id;
      let nextTheme: "light" | "dark" = "light";

      for (const el of sections) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= midY && rect.bottom > midY) {
          nextId = el.id;
          nextTheme = el.dataset.theme === "dark" ? "dark" : "light";
          break;
        }
      }

      setActiveId(nextId);
      setIsDark(nextTheme === "dark");

      if (footer) {
        const fRect = footer.getBoundingClientRect();
        setFooterCovered(fRect.top < window.innerHeight * 0.65);
      }
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });

    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <nav
      aria-label="Section navigation"
      className={`fixed top-1/2 right-5 z-30 hidden -translate-y-1/2 flex-col items-end gap-2.5 transition-opacity duration-200 lg:flex ${
        footerCovered ? "pointer-events-none opacity-0" : "opacity-100"
      } ${isDark ? "text-[#f4f4f5]" : "text-[#050505]"}`}
    >
      {NAV_SECTIONS.map((section) => {
        const isActive = activeId === section.id;
        return (
          <a
            key={section.id}
            href={`#${section.id}`}
            aria-label={`Jump to ${section.label}`}
            aria-current={isActive ? "true" : undefined}
            className="group inline-flex items-center gap-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em]"
          >
            <span
              className={`pointer-events-none whitespace-nowrap rounded-full border px-2 py-0.5 transition-all duration-150 ${
                isDark
                  ? "border-white/15 bg-[#050505]/95 text-[#f4f4f5]"
                  : "border-[var(--line-light)] bg-white/95 text-[#050505]"
              } ${
                isActive
                  ? "translate-x-0 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 2xl:opacity-80"
                  : "translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
              }`}
            >
              {section.railLabel}
            </span>
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full border border-current transition-transform duration-200 ${
                isActive ? "scale-125 bg-current" : "bg-transparent"
              }`}
            />
          </a>
        );
      })}
    </nav>
  );
}
