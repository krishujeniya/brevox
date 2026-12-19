import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="studio-grid-light flex min-h-dvh flex-col items-center justify-center bg-[var(--bg-light)] px-6 py-24 text-center"
    >
      <span className="mb-5 inline-flex items-center rounded-full border border-[var(--line-light)] bg-white px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted-light)]">
        404 · Not Found
      </span>
      <h1 className="font-display text-4xl font-semibold tracking-[-0.04em] text-[var(--ink-dark)] sm:text-6xl">
        Signal lost.
      </h1>
      <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[var(--ink-muted-light)]">
        The page you requested does not exist on brevox.pages.dev. Return to the
        overview to install Brevox or inspect the architecture.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#050505] px-6 py-3 text-sm font-medium text-white transition-opacity hover:opacity-88"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Brevox
      </Link>
    </main>
  );
}
