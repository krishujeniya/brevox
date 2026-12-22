// Pill UI: micro smoked-glass round `B` button, always-on-top, non-focusable.
// Click toggles dictation; right-click cancels. Hover tooltip & screen-reader
// live region carry phase/mode/error/partial text without cluttering the UI.

import { invoke, listen, isTauri } from "./api.js";
import type { DaemonSnapshot } from "./types.js";

// Original sculpted high-contrast retro-serif `B` monogram (zero external fonts).
const MONOGRAM_B_SVG = `<svg class="b-mark" viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" focusable="false">
  <path fill-rule="evenodd" d="M5.0 4.5H17.8C22.9 4.5 25.0 6.5 25.0 9.8C25.0 12.6 23.1 14.5 18.8 15.0C23.9 15.5 26.8 17.8 26.8 21.6C26.8 25.5 23.6 27.6 17.6 27.6H5.0V26.4C7.7 26.2 9.0 25.2 9.0 22.8V9.2C9.0 6.8 7.7 5.8 5.0 5.6V4.5ZM14.0 5.8V14.3H16.2C19.0 14.3 20.4 12.9 20.4 10.0C20.4 7.1 19.0 5.8 16.2 5.8H14.0ZM14.0 15.7V26.3H17.0C20.2 26.3 21.8 24.6 21.8 21.0C21.8 17.4 20.1 15.7 16.8 15.7H14.0Z" />
</svg>`;

export async function mountPill(): Promise<void> {
  document.documentElement.classList.add("pill-mode");
  document.body.classList.add("pill-mode");
  document.body.innerHTML = `
    <button type="button" id="pill" class="phase-idle" aria-label="Toggle dictation" aria-pressed="false" title="Brevox — click to toggle, Esc to cancel">
      <span class="pill-state pill-state--recording" aria-hidden="true"></span>
      <span class="pill-state pill-state--processing" aria-hidden="true"></span>
      <span class="pill-state pill-state--error" aria-hidden="true"></span>
      <span class="pill-ring" aria-hidden="true"></span>
      ${MONOGRAM_B_SVG}
    </button>
    <span id="pill-sr" class="sr-only" role="status" aria-live="polite"></span>`;

  const pill = document.getElementById("pill") as HTMLButtonElement;
  const sr = document.getElementById("pill-sr")!;

  let lastSnap: DaemonSnapshot | null = null;
  let noticeTimer: number | null = null;

  function render(s: DaemonSnapshot): void {
    // Clear any lingering warning notice once a new active phase starts.
    if (noticeTimer !== null && (s.phase === "recording" || s.phase === "processing")) {
      window.clearTimeout(noticeTimer);
      noticeTimer = null;
    }
    delete pill.dataset.notice;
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
      // Replace phase class cleanly so recording/processing pulse stops during error notice.
      pill.className = "phase-error";
      pill.dataset.notice = "true";
      noticeTimer = window.setTimeout(() => {
        noticeTimer = null;
        delete pill.dataset.notice;
        if (lastSnap) render(lastSnap);
        else pill.className = "phase-idle";
      }, 6000);
    });
  }
}
