import type { Metadata } from "next";
import { DocRenderer } from "@/components/DocRenderer";
import { TERMS_DOC } from "@/lib/generated-terms";
import { SITE_URL } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "Terms of Service — Brevox",
  description:
    "Terms governing use of Brevox: free MIT-licensed software, BYOK Gemini API costs, acceptable use, and disclaimer of warranties.",
  alternates: {
    canonical: "/terms",
  },
  openGraph: {
    type: "article",
    url: `${SITE_URL}/terms`,
    siteName: "Brevox",
    title: "Terms of Service — Brevox",
    description: "Terms of service for Brevox.",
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

export default function TermsPage() {
  return <DocRenderer doc={TERMS_DOC} activeHref="/terms" />;
}
