import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { LINKS, SITE_URL } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "About — Brevox",
  description:
    "Brevox is a local-first voice-to-prompt dictation tool for Linux, macOS, and Windows — built by Krish Ujeniya, MIT licensed, zero telemetry.",
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/about`,
    siteName: "Brevox",
    title: "About — Brevox",
    description:
      "Local-first voice-to-prompt dictation: speak once, get a structured prompt. RAM-only audio, your Gemini key, zero telemetry.",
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

const PIPELINE_STEPS = [
  {
    label: "Hotkey",
    body: "Ctrl+Shift+Space toggles dictation; Esc cancels. The pill shows live state — listening, transcribing, formatting, done.",
  },
  {
    label: "Capture",
    body: "cpal records the mic and rubato resamples to 16 kHz mono PCM in 100 ms chunks, held in an 18.3 MiB RAM ring buffer.",
  },
  {
    label: "Transcribe",
    body: "Gemini Live streams input transcription over WebSocket (SMART mode, hybrid VAD, 9-minute rollover). If the socket drops, buffered audio retries once, then falls back to the batch transcribe API.",
  },
  {
    label: "Format",
    body: "A second pass on gemini-3.5-flash-lite rewrites the transcript into your active prompt mode — Architect spec, dense CLI-agent instruction, bug report, clean dictation, or a custom template — capped at 400 output tokens.",
  },
  {
    label: "Scrub & paste",
    body: "A local scrubber masks credential-shaped strings (API keys, bearer tokens, PEM blocks) before the text reaches Stage 2 or the clipboard. The paste engine injects it via clipboard, enigo, wtype/ydotool on Wayland, or PowerShell on Windows.",
  },
] as const;

const PRIVACY_POINTS = [
  {
    title: "Audio stays in RAM",
    body: "Captured audio lives in a fixed-size ring buffer (~18.3 MiB) and is freed the moment you stop recording. It is never written to disk, never logged, and never cached to a file.",
  },
  {
    title: "Your key, your keychain",
    body: "The Gemini API key is stored in the OS credential store — GNOME Keyring on Linux, macOS Keychain, or Windows Credential Manager — never in a plaintext config file.",
  },
  {
    title: "One network endpoint",
    body: "The app talks exclusively to generativelanguage.googleapis.com. There is no telemetry, no analytics, no crash reporting, and no account system.",
  },
  {
    title: "Secrets get masked",
    body: "Before formatting output or touching the clipboard, a local scrubber replaces API keys, bearer tokens, and PEM blocks with placeholders — dictated secrets don't leak into prompts.",
  },
  {
    title: "Update checks are optional",
    body: "When enabled, the built-in updater contacts GitHub Releases only to look for new versions. You can disable it or ignore it entirely — the app works the same without it.",
  },
] as const;

export default function AboutPage() {
  return (
    <div className="min-h-dvh bg-white text-[#050505]">
      <SiteHeader />

      <main
        id="main-content"
        className="mx-auto max-w-[760px] px-6 pt-28 pb-24 sm:px-8"
      >
        <header>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#525252]">
            About · MIT · Linux · macOS · Windows
          </p>
          <h1 className="mt-3 font-display text-[clamp(2.4rem,5vw,3.6rem)] leading-[1.04] font-semibold tracking-[-0.045em] text-[#050505]">
            About Brevox
          </h1>
          <p className="mt-5 max-w-[62ch] text-[16px] leading-[1.75] text-[#404040]">
            Brevox is a local-first dictation tool that turns speech into
            structured prompts. You hold one hotkey, speak, and release — the
            transcript is formatted into the prompt style you need and pasted
            at your cursor, ready to send to a coding agent or chatbot.
          </p>
        </header>

        <section aria-labelledby="about-why" className="mt-16 border-t border-[#e5e5e5] pt-10">
          <h2
            id="about-why"
            className="font-display text-[1.45rem] font-semibold tracking-[-0.03em] text-[#050505]"
          >
            Why it exists
          </h2>
          <div className="mt-4 space-y-4 text-[15px] leading-[1.75] text-[#404040]">
            <p>
              Prompts for coding agents are long, precise, and structured —
              context, constraints, acceptance criteria, repro steps. Typing
              them breaks flow, and pasting a raw transcript produces a sloppy
              request the agent has to guess at.
            </p>
            <p>
              Brevox closes that gap. Dictation handles both halves: speech-to-
              text and transcript-to-prompt. What reaches your clipboard is
              already a prompt, not a transcript — in one of five modes
              (Architect, CLI Agent, Bug Report, Clean Dictation, or a custom
              template you define), or verbatim if you just want the words.
            </p>
          </div>
        </section>

        <section aria-labelledby="about-how" className="mt-14 border-t border-[#e5e5e5] pt-10">
          <h2
            id="about-how"
            className="font-display text-[1.45rem] font-semibold tracking-[-0.03em] text-[#050505]"
          >
            How it works
          </h2>
          <ol className="mt-6 space-y-0">
            {PIPELINE_STEPS.map((step, idx) => (
              <li
                key={step.label}
                className="grid grid-cols-[32px_minmax(0,1fr)] gap-4 border-b border-[#e5e5e5] py-5 last:border-b-0"
              >
                <span className="pt-0.5 font-mono text-[11px] text-[#525252]">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-display text-[15px] font-semibold tracking-[-0.02em] text-[#050505]">
                    {step.label}
                  </h3>
                  <p className="mt-1.5 text-[14px] leading-[1.7] text-[#525252]">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-[14px] leading-[1.7] text-[#525252]">
            It&apos;s a Tauri v2 desktop app with a Rust daemon — under 15 MB,
            idle RAM under 80 MB — using your own Gemini API key (BYOK). No
            local model, no cloud middleman: audio goes to Google Gemini and
            nowhere else.
          </p>
        </section>

        <section
          id="privacy"
          aria-labelledby="about-privacy"
          className="mt-14 scroll-mt-24 border-t border-[#e5e5e5] pt-10"
        >
          <h2
            id="about-privacy"
            className="font-display text-[1.45rem] font-semibold tracking-[-0.03em] text-[#050505]"
          >
            Privacy
          </h2>
          <p className="mt-4 max-w-[62ch] text-[15px] leading-[1.75] text-[#404040]">
            Brevox is built so that the only data leaving your machine is the
            audio you deliberately dictate, sent only while you dictate it.
            The specifics:
          </p>
          <ul className="mt-6 space-y-0">
            {PRIVACY_POINTS.map((point) => (
              <li
                key={point.title}
                className="border-b border-[#e5e5e5] py-5 last:border-b-0"
              >
                <h3 className="font-display text-[15px] font-semibold tracking-[-0.02em] text-[#050505]">
                  {point.title}
                </h3>
                <p className="mt-1.5 text-[14px] leading-[1.7] text-[#525252]">
                  {point.body}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[14px] leading-[1.7] text-[#525252]">
            Run <code className="rounded border border-[#e5e5e5] bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-[0.84em] text-[#050505]">brevox --diagnose</code>{" "}
            anytime to audit microphone access, paste engines, and portals
            locally.
          </p>
        </section>

        <section aria-labelledby="about-credit" className="mt-14 border-t border-[#e5e5e5] pt-10">
          <h2
            id="about-credit"
            className="font-display text-[1.45rem] font-semibold tracking-[-0.03em] text-[#050505]"
          >
            Credits
          </h2>
          <div className="mt-4 space-y-4 text-[15px] leading-[1.75] text-[#404040]">
            <p>
              Brevox is built and maintained by{" "}
              <a
                href={LINKS.author}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#050505] underline decoration-[#a3a3a3] underline-offset-4 transition-colors hover:decoration-[#050505]"
              >
                Krish Ujeniya
              </a>
              . It&apos;s free, MIT licensed, and the source is on{" "}
              <a
                href={LINKS.repo}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#050505] underline decoration-[#a3a3a3] underline-offset-4 transition-colors hover:decoration-[#050505]"
              >
                GitHub
              </a>
              . If it saves you time,{" "}
              <a
                href={LINKS.sponsor}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#050505] underline decoration-[#a3a3a3] underline-offset-4 transition-colors hover:decoration-[#050505]"
              >
                sponsoring the project
              </a>{" "}
              keeps it going.
            </p>
            <p className="flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] font-medium">
              <Link href={LINKS.docs} className="underline underline-offset-4 transition-opacity hover:opacity-75">
                Documentation
              </Link>
              <Link href={LINKS.gettingStarted} className="underline underline-offset-4 transition-opacity hover:opacity-75">
                Getting Started
              </Link>
              <Link href={LINKS.faq} className="underline underline-offset-4 transition-opacity hover:opacity-75">
                FAQ
              </Link>
              <a href={LINKS.releases} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 transition-opacity hover:opacity-75">
                Releases ↗
              </a>
            </p>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
