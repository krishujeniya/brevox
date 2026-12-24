import Link from "next/link";
import { BrandHomeLink } from "./nav-links";
import { HeaderDownloadCta } from "./InstallCommandBar";
import { LINKS } from "@/lib/site-data";

/* Server-rendered chrome: static markup is not hydrated by the client
   bundle. The scroll engine reaches it via #corner-header. */
export function SiteHeader() {
  return (
    <header id="corner-header" className="is-light-scene">
      <BrandHomeLink />
      <nav className="hdr-nav" aria-label="Primary">
        <Link className="hdr-link hdr-docs" href={LINKS.docs} prefetch={false}>
          Docs
        </Link>
        <a
          className="hdr-link"
          href={LINKS.repo}
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub
        </a>
        <HeaderDownloadCta />
      </nav>
    </header>
  );
}
