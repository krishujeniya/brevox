import type { Metadata } from "next";
import { DocRenderer } from "@/components/DocRenderer";
import { GETTING_STARTED_DOC } from "@/lib/generated-getting-started";
import { LINKS, SITE_URL } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "Getting Started — Brevox",
  description:
    "Install Brevox with SHA-256 verification, add your Gemini API key to your OS keychain, and dictate your first structured prompt in under five minutes.",
  alternates: {
    canonical: "/getting-started",
  },
  openGraph: {
    type: "article",
    url: `${SITE_URL}/getting-started`,
    siteName: "Brevox",
    title: "Getting Started — Brevox",
    description:
      "From zero to your first voice-to-prompt dictation on Linux, macOS, or Windows.",
    images: [{ url: "/og-image.png", width: 1280, height: 640, alt: "Brevox" }],
  },
};

export default function GettingStartedPage() {
  return (
    <DocRenderer
      doc={GETTING_STARTED_DOC}
      sourceLabel="docs/getting-started.md"
      sourceUrl={LINKS.gettingStartedSource}
    />
  );
}
