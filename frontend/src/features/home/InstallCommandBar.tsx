"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "../../components/icons";
import { copyTextToClipboard } from "@/lib/clipboard";
import { usePlatformTarget } from "@/lib/platform-download";
import { VERSION_LABEL } from "@/lib/site-data";

/* Platform detection resolves in a post-hydration effect. Keeping the hook
   in these leaf components means that state update re-renders only the CTA
   and command bar instead of the entire scroll-scene tree. */
export function HeaderDownloadCta() {
  const target = usePlatformTarget();
  return (
    <a
      href={target.downloadUrl}
      rel="noopener noreferrer"
      target={target.artifactFile ? undefined : "_blank"}
      className="hdr-cta"
      aria-label={`Download Brevox ${VERSION_LABEL} for ${target.shortLabel}`}
      title={target.shortLabel}
    >
      Download
    </a>
  );
}

export function InstallCommandBar() {
  const target = usePlatformTarget();
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [copyAnnouncement, setCopyAnnouncement] = useState("");
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commandRef = useRef<string>(target.oneLineCommand);
  const lastCopyMsgRef = useRef("");

  const reportCopy = (ok: boolean) => {
    setCopyState(ok ? "copied" : "failed");
    let msg = ok ? "Copied install command" : "Copy failed";
    if (msg === lastCopyMsgRef.current) msg += "\u00A0";
    lastCopyMsgRef.current = msg;
    setCopyAnnouncement("");
    requestAnimationFrame(() => setCopyAnnouncement(msg));
    if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopyState("idle");
      setCopyAnnouncement("");
    }, 1800);
  };

  useEffect(() => {
    commandRef.current = target.oneLineCommand;
  }, [target.oneLineCommand]);

  useEffect(() => {
    const triggerCopy = async () => {
      const ok = await copyTextToClipboard(commandRef.current);
      reportCopy(ok);
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      const el = ev.target as HTMLElement | null;
      const isEditable =
        el !== null &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.tagName === "SELECT" ||
          el.isContentEditable);
      if (isEditable) return;

      if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.code === "Space") {
        ev.preventDefault();
        void triggerCopy();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyCommand = async () => {
    const ok = await copyTextToClipboard(commandRef.current);
    reportCopy(ok);
  };

  return (
    <div
      className={`brevox-single-bar${copyState === "copied" ? " is-copied" : ""}`}
      role="group"
      aria-label="One-line install command"
    >
      <button
        type="button"
        className="s1-bar-copy-icon"
        onClick={handleCopyCommand}
        aria-label="Copy install command"
        data-copied={copyState === "copied" ? "true" : undefined}
        data-failed={copyState === "failed" ? "true" : undefined}
      >
        {copyState === "copied" ? (
          <Check className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Copy className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
      <span className="pill-wave" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
      </span>
      <button
        type="button"
        className="s1-bar-cmd-btn"
        onClick={handleCopyCommand}
        aria-label={
          copyState === "copied"
            ? "Copied to clipboard!"
            : copyState === "failed"
              ? "Copy failed — select and copy manually"
              : `Copy install command: ${target.oneLineCommand}`
        }
      >
        <code className="s1-bar-cmd">
          {copyState === "copied"
            ? "Copied to clipboard!"
            : copyState === "failed"
              ? "Copy failed — select and copy manually"
              : target.oneLineCommand}
        </code>
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {copyAnnouncement}
      </span>
    </div>
  );
}
