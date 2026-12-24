import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "../components/icons";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Page not found — Brevox",
  description: "The requested page does not exist on brevox.pages.dev.",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="min-h-dvh bg-white text-[#050505]">
      <SiteHeader />
      <main
        id="main-content"
        className="mx-auto flex min-h-[72dvh] max-w-[760px] flex-col justify-center px-6 pt-28 pb-20 sm:px-8"
      >
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#525252]">
          404 · Not Found
        </p>
        <h1 className="mt-3 font-display text-[clamp(2.5rem,6vw,4.5rem)] leading-[1.02] font-semibold tracking-[-0.045em] text-[#050505]">
          Page not found.
        </h1>
        <p className="mt-4 max-w-[48ch] text-[15.5px] leading-[1.7] text-[#525252]">
          This route does not exist on brevox.pages.dev. Return to the homepage or
          open the documentation.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full bg-[#050505] px-5 py-2.5 text-[13.5px] font-medium text-white transition-opacity hover:opacity-88"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Brevox</span>
          </Link>
          <Link
            href="/docs"
            className="inline-flex items-center rounded-full border border-[#dcdcdc] px-5 py-2.5 text-[13.5px] font-medium text-[#050505] transition-colors hover:border-[#050505]"
          >
            Documentation
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
