import type { Metadata } from "next";
import { DocRenderer } from "@/components/DocRenderer";
import { USAGE_DOC } from "@/lib/generated-usage";
import { SITE_URL } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "Usage Guide — Brevox Docs",
  description:
    "How to use the Brevox floating B pill, hotkeys, 5 prompt modes, custom vocabulary, per-app overrides, and CLI flags.",
  alternates: {
    canonical: "/docs/usage",
  },
  openGraph: {
    type: "article",
    url: `${SITE_URL}/docs/usage`,
    siteName: "Brevox",
    title: "Usage Guide — Brevox Docs",
    description:
      "Pill states, hotkeys, prompt modes, settings reference, and CLI commands for Brevox.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "Brevox by Krish Ujeniya — Voice-to-Prompt Dictation",
      },
    ],
  },
};

export default function DocsUsagePage() {
  return (
    <DocRenderer
      doc={USAGE_DOC}
      activeHref="/docs/usage"
    />
  );
}
