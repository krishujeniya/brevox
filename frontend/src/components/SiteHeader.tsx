"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DirectDownloadLink } from "@/components/DirectDownloadLink";
import { LINKS } from "@/lib/site-data";

export function SiteHeader() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("section[data-theme], footer[data-theme]"),
    );
    if (sections.length === 0) return;

    let rafId: number | null = null;
    const probeTheme = () => {
      rafId = null;
      const probeY = 44;
      let activeTheme: "light" | "dark" = "light";
      for (const section of sections) {
        const rect = section.getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom > probeY) {
          activeTheme = section.dataset.theme === "dark" ? "dark" : "light";
          break;
        }
      }
      setIsDark(activeTheme === "dark");
    };

    const scheduleProbe = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(probeTheme);
      }
    };

    probeTheme();
    window.addEventListener("scroll", scheduleProbe, { passive: true });
    window.addEventListener("resize", scheduleProbe, { passive: true });

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleProbe);
      window.removeEventListener("resize", scheduleProbe);
    };
  }, []);

  return (
    <header
      className={`fixed top-0 right-0 left-0 z-40 border-b backdrop-blur-md transition-colors duration-200 ${
        isDark
          ? "border-white/10 bg-[#050505]/95 text-[#f4f4f5]"
          : "border-[var(--line-light)] bg-[#f7f7f7]/96 text-[#050505]"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <Link
          href="/#overview"
          className="inline-flex items-center gap-2.5 font-display text-[15px] font-semibold uppercase tracking-[0.08em]"
        >
          <span
            className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tracking-normal transition-colors ${
              isDark ? "bg-white text-[#050505]" : "bg-[#050505] text-white"
            }`}
            aria-hidden="true"
          >
            B
          </span>
          <span>Brevox</span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-4 sm:gap-6">
          <Link
            href="/#pipeline"
            className="hidden text-[13.5px] font-medium opacity-75 transition-opacity hover:opacity-100 md:inline"
          >
            Pipeline
          </Link>
          <Link
            href="/#modes"
            className="hidden text-[13.5px] font-medium opacity-75 transition-opacity hover:opacity-100 md:inline"
          >
            Modes
          </Link>
          <Link
            href={LINKS.privacy}
            className="hidden text-[13.5px] font-medium opacity-75 transition-opacity hover:opacity-100 md:inline"
          >
            Privacy
          </Link>
          <Link
            href={LINKS.docs}
            className="text-[13.5px] font-medium opacity-75 transition-opacity hover:opacity-100"
          >
            Docs
          </Link>
          <a
            href={LINKS.repo}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden text-[13.5px] font-medium opacity-75 transition-opacity hover:opacity-100 sm:inline"
          >
            GitHub
          </a>
          <DirectDownloadLink
            className={`whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-medium transition-[transform,opacity,background-color,color] hover:-translate-y-px hover:opacity-90 ${
              isDark ? "bg-white text-[#050505]" : "bg-[#050505] text-white"
            }`}
          >
            Download
          </DirectDownloadLink>
        </nav>
      </div>
    </header>
  );
}
