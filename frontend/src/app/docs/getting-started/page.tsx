import type { Metadata } from "next";
import { DocRenderer } from "@/components/DocRenderer";
import { GETTING_STARTED_DOC } from "@/lib/generated-getting-started";
import { SITE_URL } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "Getting Started — Brevox Docs",
  description:
    "Install Brevox with SHA-256 verification, add your Gemini API key to your OS keychain, and dictate your first structured prompt in under five minutes.",
  alternates: {
    canonical: "/docs/getting-started",
  },
  openGraph: {
    type: "article",
    url: `${SITE_URL}/docs/getting-started`,
    siteName: "Brevox",
    title: "Getting Started — Brevox Docs",
    description:
      "From zero to your first voice-to-prompt dictation on Linux, macOS, or Windows.",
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

export default function DocsGettingStartedPage() {
  return (
    <DocRenderer
      doc={GETTING_STARTED_DOC}
      activeHref="/docs/getting-started"
    />
  );
}
