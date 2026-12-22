"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowUp } from "lucide-react";
import { LINKS } from "@/lib/site-data";

export function SiteFooter() {
  const wordmarkRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = wordmarkRef.current;
    if (!el || typeof window === "undefined") return;

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let observer: IntersectionObserver | null = null;

    const mountObserver = () => {
      observer?.disconnect();
      observer = null;
      if (mq.matches || !("IntersectionObserver" in window)) {
        document.documentElement.classList.remove("has-motion");
        el.classList.add("in-view");
        return;
      }

      document.documentElement.classList.add("has-motion");

      // Continuous midpoint toggle matching OriginalHome without per-frame reflows.
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            el.classList.toggle("in-view", entry.isIntersecting);
          }
        },
        { threshold: 0.25 },
      );
      observer.observe(el);
    };

    mountObserver();

    const onMotionChange = () => {
      mountObserver();
    };
    mq.addEventListener("change", onMotionChange);

    return () => {
      observer?.disconnect();
      mq.removeEventListener("change", onMotionChange);
      document.documentElement.classList.remove("has-motion");
    };
  }, []);

  function scrollToTop() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  }

  return (
    <footer
      id="site-footer"
      data-theme="dark"
      className="relative z-20 border-t border-white/10 bg-[#050505] text-[#f4f4f5]"
    >
      <div className="mx-auto flex max-w-[1400px] flex-col gap-7 px-4 pt-12 pb-6 sm:gap-10 sm:px-8 sm:pt-16 sm:pb-8 lg:px-16">
        <div className="flex flex-wrap items-center justify-between gap-6 border-b border-white/10 pb-8">
          <p className="text-[13px] text-[var(--ink-muted-dark)]">
            © 2026 Brevox — Speak once. Get a perfect prompt.
          </p>
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] font-medium text-[var(--ink-muted-dark)]"
          >
            <Link href={LINKS.docs} className="transition-colors hover:text-white">
              Docs
            </Link>
            <Link
              href={LINKS.gettingStarted}
              className="transition-colors hover:text-white"
            >
              Getting Started
            </Link>
            <Link href={LINKS.usage} className="transition-colors hover:text-white">
              Usage
            </Link>
            <Link href={LINKS.changelog} className="transition-colors hover:text-white">
              Changelog
            </Link>
            <Link
              href={LINKS.about}
              className="transition-colors hover:text-white"
            >
              About
            </Link>
            <Link
              href={LINKS.troubleshooting}
              className="transition-colors hover:text-white"
            >
              Troubleshooting
            </Link>
            <Link href={LINKS.faq} className="transition-colors hover:text-white">
              FAQ
            </Link>
            <Link href={LINKS.terms} className="transition-colors hover:text-white">
              Terms
            </Link>
            <a
              href={LINKS.issues}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-white"
            >
              Report an issue
            </a>
            <a href={LINKS.llms} className="transition-colors hover:text-white">
              llms.txt
            </a>
            <a
              href={LINKS.agyos}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-white"
            >
              AGYOS
            </a>
            <a
              href={LINKS.sponsor}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-white"
            >
              Sponsor
            </a>
            <a
              href={LINKS.repo}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-white"
            >
              GitHub
            </a>
          </nav>
        </div>

        <div
          className="flex justify-center overflow-hidden py-6 select-none"
          aria-hidden="true"
        >
          <div
            ref={wordmarkRef}
            className="footer-wordmark flex items-baseline justify-center whitespace-nowrap font-display text-[clamp(2.8rem,15vw,13rem)] leading-[0.9] font-semibold tracking-[-0.045em] text-white"
          >
            <span className="footer-part footer-left">
              <span className="footer-letter">B</span>
              <span className="footer-letter">R</span>
              <span className="footer-letter">E</span>
            </span>
            <span className="footer-part footer-right">
              <span className="footer-letter footer-float-1">V</span>
              <span className="footer-letter footer-float-2">O</span>
              <span className="footer-letter footer-float-3">X</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--ink-muted-dark)]">
            <span>Brevox</span>
            <span className="text-white/25" aria-hidden="true">
              /
            </span>
            <a
              href={LINKS.author}
              target="_blank"
              rel="author noopener noreferrer"
              className="transition-colors hover:text-white"
            >
              Built by Krish Ujeniya
            </a>
          </div>
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-[13px] font-medium text-[var(--ink-muted-dark)] transition-[transform,color] hover:-translate-y-px hover:text-white"
          >
            <span>Back to top</span>
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </footer>
  );
}
