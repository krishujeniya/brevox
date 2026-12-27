import type { Metadata } from "next";
import { DocRenderer } from "@/components/DocRenderer";
import { CHANGELOG_DOC } from "@/lib/generated-changelog";
import { SITE_URL } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "Changelog — Brevox",
  description:
    "Release notes for every Brevox version: new features, platform support, installers, and fixes.",
  alternates: {
    canonical: "/changelog",
  },
  openGraph: {
    type: "article",
    url: `${SITE_URL}/changelog`,
    siteName: "Brevox",
    title: "Changelog — Brevox",
    description: "What's new in every Brevox release.",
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

export default function ChangelogPage() {
  return <DocRenderer doc={CHANGELOG_DOC} activeHref="/changelog" />;
}
