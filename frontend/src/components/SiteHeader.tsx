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
    if (sections.length === 0 || !("IntersectionObserver" in window)) return;

    const active = new Map<Element, "light" | "dark">();
    let lastIsDark: boolean | null = null;
    let lastHeight = window.innerHeight;
    let observer: IntersectionObserver | null = null;

    const commitTheme = () => {
      let nextTheme: "light" | "dark" = "light";
      for (const section of sections) {
        const theme = active.get(section);
        if (theme) {
          nextTheme = theme;
          break;
        }
      }
      const nextIsDark = nextTheme === "dark";
      if (lastIsDark !== nextIsDark) {
        lastIsDark = nextIsDark;
        setIsDark(nextIsDark);
      }
    };

    // Zero scroll listeners and zero per-frame getBoundingClientRect() via a 1px probe band at y=44px.
    const observeProbeLine = () => {
      observer?.disconnect();
      active.clear();
      const vh = window.innerHeight;
      if (vh < 46) {
        if (lastIsDark !== false) {
          lastIsDark = false;
          setIsDark(false);
        }
        return;
      }
      const bottomInset = vh - 45;
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const el = entry.target as HTMLElement;
            if (entry.isIntersecting) {
              active.set(el, el.dataset.theme === "dark" ? "dark" : "light");
            } else {
              active.delete(el);
            }
          }
          commitTheme();
        },
        { rootMargin: `-44px 0px -${bottomInset}px 0px`, threshold: 0 },
      );
      for (const section of sections) {
        observer.observe(section);
      }
    };

    const onResize = () => {
      if (window.innerHeight === lastHeight) return;
      lastHeight = window.innerHeight;
      observeProbeLine();
    };

    observeProbeLine();
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", onResize);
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
