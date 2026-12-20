import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Brevox",
    short_name: "Brevox",
    description:
      "Voice-to-prompt dictation powered by Gemini. Native Tauri v2 desktop app (<15 MB) with RAM-only audio and OS keychain security.",
    start_url: "/",
    display: "browser",
    background_color: "#f7f7f7",
    theme_color: "#050505",
    icons: [
      {
        src: "/favicon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/favicon.png",
        sizes: "128x128",
        type: "image/png",
      },
    ],
  };
}
