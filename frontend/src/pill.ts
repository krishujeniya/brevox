// Pill UI: compact round mic-only button, always-on-top, non-focusable.
// Click toggles dictation; right-click cancels. Hover tooltip & screen-reader
// live region carry phase/mode/error/partial text without cluttering the UI.

import { invoke, listen, isTauri } from "./api.js";
import type { DaemonSnapshot } from "./types.js";

const MIC_ICON_SVG = `<svg class="mic-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
  <rect x="9" y="2" width="6" height="12" rx="3" />
  <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
  <line x1="12" y1="19" x2="12" y2="22" />
  <line x1="8" y1="22" x2="16" y2="22" />
</svg>`;

export async function mountPill(): Promise<void> {
  document.documentElement.classList.add("pill-mode");
  document.body.classList.add("pill-mode");
  document.body.innerHTML = `
    <button type="button" id="pill" class="phase-idle" aria-label="Toggle dictation" aria-pressed="false" title="Brevox — click to toggle, Esc to cancel">
      ${MIC_ICON_SVG}
    </button>
    <span id="pill-sr" class="sr-only" role="status" aria-live="polite"></span>`;

  const pill = document.getElementById("pill") as HTMLButtonElement;
  const sr = document.getElementById("pill-sr")!;

  let lastSnap: DaemonSnapshot | null = null;
  let noticeTimer: number | null = null;

  function render(s: DaemonSnapshot): void {
    lastSnap = s;
    pill.className = `phase-${s.phase}`;
    pill.setAttribute("aria-pressed", s.phase === "recording" ? "true" : "false");
    const statusText =
      s.phase === "recording" ? (s.partial ? `Recording (${s.mode}): ${s.partial}` : `Recording (${s.mode})`) :
      s.phase === "processing" ? `Processing (${s.mode})` :
      s.phase === "error" ? `Error: ${s.error ?? "unknown"}` :
      `Brevox (${s.mode}) — click to toggle, Esc to cancel`;
    pill.title = statusText;
    pill.setAttribute("aria-label", statusText);
    sr.textContent = statusText;
  }

  pill.addEventListener("click", () => {
    void invoke("toggle_dictation").catch(() => undefined);
  });

  // Right-click: cancel during recording (contextmenu keeps it simple).
  pill.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    void invoke("cancel_dictation").catch(() => undefined);
  });

  if (isTauri()) {
    const snap = await invoke<DaemonSnapshot>("get_snapshot").catch(() => null);
    if (snap) render(snap);
    await listen<DaemonSnapshot>("brevox://state", render);
    // Non-fatal notices (e.g. startup model-check warnings) surface briefly.
    await listen<{ level: string; message: string }>("brevox://notice", (n) => {
      if (noticeTimer !== null) window.clearTimeout(noticeTimer);
      pill.title = n.message;
      pill.setAttribute("aria-label", n.message);
      sr.textContent = n.message;
      pill.classList.add("phase-error");
      noticeTimer = window.setTimeout(() => {
        noticeTimer = null;
        pill.classList.remove("phase-error");
        if (lastSnap) render(lastSnap);
      }, 6000);
    });
  }
}
