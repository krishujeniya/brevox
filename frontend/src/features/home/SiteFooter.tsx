import Link from "next/link";
import { BackToTopButton } from "./nav-links";
import { LINKS } from "@/lib/site-data";

/* Server-rendered chrome: static markup is not hydrated by the client
   bundle. The scroll engine reaches it via #site-footer / #footer-wordmark. */
export function SiteFooter() {
  return (
    <footer className="site-footer" id="site-footer">
      <div className="footer-shell">
        <div className="footer-top">
          <div className="footer-tagline">
            © 2026 Brevox — Speak once. Get a perfect prompt.
          </div>
          <nav className="footer-links" aria-label="Footer">
            <Link href={LINKS.docs}>Docs</Link>
            <Link href={LINKS.gettingStarted}>Getting Started</Link>
            <Link href={LINKS.usage}>Usage</Link>
            <Link href={LINKS.changelog}>Changelog</Link>
            <Link href={LINKS.about}>About</Link>
            <Link href={LINKS.faq}>FAQ</Link>
            <Link href={LINKS.terms}>Terms</Link>
            <Link href={LINKS.troubleshooting}>Troubleshooting</Link>
            <a href={LINKS.agyos} target="_blank" rel="noopener noreferrer">
              AGYOS
            </a>
            <a href={LINKS.sponsor} target="_blank" rel="noopener noreferrer">
              Sponsor
            </a>
            <a href={LINKS.repo} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
          </nav>
        </div>

        <div className="footer-banner" aria-hidden="true">
          <div className="footer-wordmark" id="footer-wordmark">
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

        <div className="footer-bottom">
          <div className="footer-meta">
            <span>Brevox</span>
            <span className="footer-sep">/</span>
            <a href={LINKS.author} target="_blank" rel="author noopener noreferrer">
              Built by Krish Ujeniya
            </a>
          </div>
          <BackToTopButton />
        </div>
      </div>
    </footer>
  );
}
