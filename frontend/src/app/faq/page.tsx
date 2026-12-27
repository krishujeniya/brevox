import type { Metadata } from "next";
import { DocRenderer } from "@/components/DocRenderer";
import { FAQ_DOC } from "@/lib/generated-faq";
import { SITE_URL } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "FAQ — Brevox Docs",
  description:
    "Answers to common Brevox questions: cost, platforms, RAM-only audio, API key storage, Wayland paste, prompt modes, and uninstalling.",
  alternates: {
    canonical: "/faq",
  },
  openGraph: {
    type: "article",
    url: `${SITE_URL}/faq`,
    siteName: "Brevox",
    title: "FAQ — Brevox Docs",
    description: "Common questions about Brevox, answered.",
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

export default function FaqPage() {
  return <DocRenderer doc={FAQ_DOC} activeHref="/faq" />;
}
