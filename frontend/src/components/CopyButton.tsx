"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Check, Copy } from "lucide-react";
import { copyTextToClipboard } from "@/lib/clipboard";

let lastAnnouncement = "";

type CopyButtonProps = {
  text: string;
  label?: string;
  ariaLabel?: string;
  className?: string;
};

export function CopyButton({
  text,
  label = "Copy",
  ariaLabel,
  className = "",
}: CopyButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [announcement, setAnnouncement] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    const ok = await copyTextToClipboard(text);
    setStatus(ok ? "copied" : "failed");
    let msg = ok ? "Copied" : "Copy failed";
    // Append NBSP on identical repeats so VoiceOver announces consecutive copies.
    if (msg === lastAnnouncement) msg += "\u00A0";
    lastAnnouncement = msg;
    setAnnouncement("");
    requestAnimationFrame(() => setAnnouncement(msg));
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setStatus("idle");
      setAnnouncement("");
    }, 1800);
  }

  return (
    <span className="inline-flex shrink-0 items-center">
      <button
        type="button"
        onClick={handleCopy}
        aria-label={ariaLabel}
        data-copied={status === "copied" ? "true" : undefined}
        data-failed={status === "failed" ? "true" : undefined}
        className={`inline-flex min-h-6 min-w-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors active:scale-[0.97] ${
          status === "copied"
            ? "border-white bg-white text-[#050505]"
            : status === "failed"
              ? "border-[#f87171] bg-[#2a1215] text-[#fecaca]"
              : "border-[#333333] bg-[#1a1a1a] text-white hover:border-white"
        } ${className}`}
      >
        {status === "copied" ? (
          <>
            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Copied</span>
          </>
        ) : status === "failed" ? (
          <>
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Failed</span>
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </>
        )}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </span>
  );
}
