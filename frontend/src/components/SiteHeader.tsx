"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { DirectDownloadLink } from "@/components/DirectDownloadLink";
import { LINKS } from "@/lib/site-data";

export function SiteHeader() {
  const pathname = usePathname() || "";
  const isDocsRoute = pathname === "/docs" || pathname.startsWith("/docs/");
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("section[data-theme], footer[data-theme]"),
    );
    if (sections.length === 0 || !("IntersectionObserver" in window)) return;

    const active = new Map<Element, "light" | "dark">();
    let lastIsDark: boolean | null = null;
    let lastHeight = window.innerHeight;
    let lastProbeY = window.innerWidth >= 768 ? 66 : 54;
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

    // Zero scroll listeners and zero per-frame getBoundingClientRect() via a 1px probe band at header bottom.
    const observeProbeLine = () => {
      observer?.disconnect();
      active.clear();
      const vh = window.innerHeight;
      const probeY = window.innerWidth >= 768 ? 66 : 54;
      lastProbeY = probeY;
      if (vh < probeY + 2) {
        if (lastIsDark !== false) {
          lastIsDark = false;
          setIsDark(false);
        }
        return;
      }
      const bottomInset = vh - (probeY + 1);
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
        { rootMargin: `-${probeY}px 0px -${bottomInset}px 0px`, threshold: 0 },
      );
      for (const section of sections) {
        observer.observe(section);
      }
    };

    const onResize = () => {
      const nextProbeY = window.innerWidth >= 768 ? 66 : 54;
      if (window.innerHeight === lastHeight && nextProbeY === lastProbeY) return;
      lastHeight = window.innerHeight;
      observeProbeLine();
    };

    observeProbeLine();
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [pathname]);

  return (
    <header
      className={`docs-header fixed top-0 right-0 left-0 z-40 flex items-center justify-between gap-2 border-b px-3.5 py-3 transition-[background-color,color,border-color] duration-[200ms] min-[480px]:px-5 min-[480px]:py-3.5 md:px-[clamp(24px,4vw,48px)] md:py-4 ${
        isDark
          ? "border-white/10 bg-[#050505]/94 text-[#f4f4f5]"
          : "border-[var(--line-light)] bg-white/96 text-[#050505]"
      }`}
    >
      <Link
        href="/"
        className="inline-flex shrink-0 items-center gap-2 font-display text-[13px] font-semibold uppercase tracking-[0.05em] min-[480px]:text-[14px] md:gap-2.5 md:text-[15px] md:tracking-[0.08em]"
      >
        <Image
          src="/images/brevox-icon.svg"
          alt=""
          width={22}
          height={22}
          className="h-[22px] w-[22px] shrink-0 rounded-md md:h-6 md:w-6"
        />
        <span>BREVOX</span>
      </Link>

      <nav
        aria-label="Primary"
        className="flex min-w-0 items-center gap-2 min-[480px]:gap-3.5 md:gap-5"
      >
        <Link
          href={LINKS.docs}
          aria-current={isDocsRoute ? "page" : undefined}
          className={`text-xs font-medium transition-opacity duration-[180ms] min-[480px]:text-[13px] md:text-[13.5px] ${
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
          className="text-xs font-medium opacity-[0.72] transition-opacity duration-[180ms] hover:opacity-100 min-[480px]:text-[13px] md:text-[13.5px]"
        >
          GitHub
        </a>
        <DirectDownloadLink
          className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-[transform,opacity,background-color,color] duration-[180ms] hover:-translate-y-px hover:opacity-90 active:scale-[0.97] min-[480px]:px-3.5 min-[480px]:py-[7px] md:px-[18px] md:py-2 md:text-[13px] ${
            isDark ? "bg-white text-[#050505]" : "bg-[#050505] text-white"
          }`}
        >
          Download
        </DirectDownloadLink>
      </nav>
    </header>
  );
}
