import type { Metadata } from "next";
import { DocRenderer } from "@/components/DocRenderer";
import { PRIVACY_DOC } from "@/lib/generated-privacy";
import { LINKS, SITE_URL } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "Privacy & Security — Brevox",
  description:
    "How Brevox handles audio, transcripts, API keys, local secret scrubbing, and its single-host network allowlist (generativelanguage.googleapis.com).",
  alternates: {
    canonical: "/privacy",
  },
  openGraph: {
    type: "article",
    url: `${SITE_URL}/privacy`,
    siteName: "Brevox",
    title: "Privacy & Security — Brevox",
    description:
      "RAM-only audio, OS keychain API key storage, local secret scrubbing, and zero telemetry.",
    images: [{ url: "/og-image.png", width: 1280, height: 640, alt: "Brevox" }],
  },
};

export default function PrivacyPage() {
  return (
    <DocRenderer
      doc={PRIVACY_DOC}
      sourceLabel="docs/privacy.md"
      sourceUrl={LINKS.privacySource}
    />
  );
}
