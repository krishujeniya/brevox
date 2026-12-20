"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { DirectDownloadLink } from "@/components/DirectDownloadLink";
import { LINKS } from "@/lib/site-data";

export function SiteHeader() {
  const pathname = usePathname() || "";
  const isDocsRoute =
    pathname === "/docs" ||
    pathname.startsWith("/docs/") ||
    pathname === "/privacy" ||
    pathname === "/getting-started";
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
      className={`fixed top-0 right-0 left-0 z-40 flex items-center justify-between border-b px-[clamp(20px,4vw,48px)] py-4 transition-[background-color,color,border-color] duration-[240ms] max-[480px]:px-4 max-[480px]:py-3 ${
        isDark
          ? "border-white/10 bg-[#050505]/94 text-[#f4f4f5]"
          : "border-[var(--line-light)] bg-white/96 text-[#050505]"
      }`}
    >
      <Link
        href="/"
        className="inline-flex items-center gap-2.5 font-display text-[15px] font-semibold uppercase tracking-[0.08em]"
      >
        <span
          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold tracking-normal transition-colors duration-[240ms] ${
            isDark ? "bg-white text-[#050505]" : "bg-[#050505] text-white"
          }`}
          aria-hidden="true"
        >
          B
        </span>
        <span>BREVOX</span>
      </Link>

      <nav
        aria-label="Primary navigation"
        className="flex items-center gap-5 max-[480px]:gap-2.5 max-[420px]:gap-2"
      >
        <Link
          href={LINKS.docs}
          aria-current={isDocsRoute ? "page" : undefined}
          className={`text-[13.5px] font-medium transition-opacity duration-[180ms] max-[420px]:text-[12.5px] ${
            isDocsRoute
              ? "opacity-100 underline underline-offset-4"
              : "opacity-[0.72] hover:opacity-100"
          }`}
        >
          Docs
        </Link>
        <a
          href={LINKS.repo}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[13.5px] font-medium opacity-[0.72] transition-opacity duration-[180ms] hover:opacity-100 max-[420px]:text-[12.5px]"
        >
          GitHub
        </a>
        <DirectDownloadLink
          className={`whitespace-nowrap rounded-full px-[18px] py-2 text-[13px] font-medium transition-[transform,opacity,background-color,color] duration-[180ms] hover:-translate-y-px hover:opacity-90 max-[420px]:px-3.5 max-[420px]:py-[7px] max-[420px]:text-xs ${
            isDark ? "bg-white text-[#050505]" : "bg-[#050505] text-white"
          }`}
        >
          Download
        </DirectDownloadLink>
      </nav>
    </header>
  );
}
