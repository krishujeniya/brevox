import type { Metadata } from "next";
import { DocRenderer } from "@/components/DocRenderer";
import { TROUBLESHOOTING_DOC } from "@/lib/generated-troubleshooting";
import { SITE_URL } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "Troubleshooting — Brevox Docs",
  description:
    "Fix Wayland paste issues, hotkey conflicts, Gemini model availability warnings, and microphone selection using brevox --diagnose.",
  alternates: {
    canonical: "/docs/troubleshooting",
  },
  openGraph: {
    type: "article",
    url: `${SITE_URL}/docs/troubleshooting`,
    siteName: "Brevox",
    title: "Troubleshooting — Brevox Docs",
    description:
      "Diagnostics with brevox --diagnose, wtype/ydotool setup on Wayland, and common fixes.",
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

export default function DocsTroubleshootingPage() {
  return (
    <DocRenderer
      doc={TROUBLESHOOTING_DOC}
      activeHref="/docs/troubleshooting"
    />
  );
}
