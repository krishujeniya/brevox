import type { Metadata } from "next";
import { DocRenderer } from "@/components/DocRenderer";
import { PRIVACY_DOC } from "@/lib/generated-privacy";
import { SITE_URL } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "Privacy & Security — Brevox Docs",
  description:
    "How Brevox handles audio, transcripts, API keys, local secret scrubbing, and its single-host network allowlist (generativelanguage.googleapis.com).",
  alternates: {
    canonical: "/docs/privacy",
  },
  openGraph: {
    type: "article",
    url: `${SITE_URL}/docs/privacy`,
    siteName: "Brevox",
    title: "Privacy & Security — Brevox Docs",
    description:
      "RAM-only audio, OS keychain API key storage, local secret scrubbing, and zero telemetry.",
    images: [{ url: "/og-image.png", width: 1280, height: 640, alt: "Brevox" }],
  },
};

export default function DocsPrivacyPage() {
  return (
    <DocRenderer
      doc={PRIVACY_DOC}
      sectionLabel="Docs · Privacy & Security"
      activeHref="/docs/privacy"
    />
  );
}
