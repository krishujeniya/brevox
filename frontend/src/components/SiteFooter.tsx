"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { LINKS } from "@/lib/site-data";

export function SiteFooter() {
  const wordmarkRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const el = wordmarkRef.current;
    if (
      !el ||
      typeof window === "undefined" ||
      !("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight) return;

    const raf = requestAnimationFrame(() => setInView(false));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.2 },
    );

    observer.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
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
      <div className="mx-auto flex max-w-[1400px] flex-col gap-10 px-5 pt-16 pb-8 sm:px-8 lg:px-16">
        <div className="flex flex-wrap items-center justify-between gap-6 border-b border-white/10 pb-8">
          <p className="text-[13px] text-[var(--ink-muted-dark)]">
            © 2026 Brevox — Speak once. Get a perfect prompt.
          </p>
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] font-medium text-[var(--ink-muted-dark)]"
          >
            <a
              href={LINKS.docs}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-white"
            >
              Docs
            </a>
            <a
              href={LINKS.privacy}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-white"
            >
              Privacy
            </a>
            <a
              href={LINKS.troubleshooting}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-white"
            >
              Troubleshooting
            </a>
            <a
              href={LINKS.llms}
              className="transition-colors hover:text-white"
            >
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

        <div className="flex justify-center overflow-hidden py-6 select-none" aria-hidden="true">
          <div
            ref={wordmarkRef}
            data-in-view={inView ? "true" : "false"}
            className="footer-wordmark flex items-baseline justify-center font-display text-[clamp(3.8rem,13.5vw,192px)] leading-[0.9] font-semibold tracking-[-0.045em] text-white"
          >
            <span className="footer-part">
              <span>B</span>
              <span>R</span>
              <span>E</span>
            </span>
            <span className="footer-part footer-part-right">
              <span className="inline-block footer-float-1">V</span>
              <span className="inline-block footer-float-2">O</span>
              <span className="inline-block footer-float-3">X</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
          <div className="flex items-center gap-3 text-[13px] text-[var(--ink-muted-dark)]">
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
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-[13px] font-medium text-[var(--ink-muted-dark)] transition-all hover:-translate-y-px hover:text-white"
          >
            <span>Back to top</span>
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </footer>
  );
}
