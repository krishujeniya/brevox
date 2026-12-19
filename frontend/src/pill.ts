// Pill UI: small round `B` monogram button, always-on-top, non-focusable.
// Click toggles dictation; right-click cancels. Hover tooltip & screen-reader
// live region carry phase/mode/error/partial text without cluttering the UI.

import { invoke, listen, isTauri } from "./api.js";
import type { DaemonSnapshot } from "./types.js";

// Original high-contrast retro-serif `B` vector monogram (zero external fonts).
const MONOGRAM_B_SVG = `<svg class="b-mark" viewBox="0 0 32 32" width="22" height="22" aria-hidden="true" focusable="false">
  <path fill-rule="evenodd" d="M5.6 4.6H18.2C23.0 4.6 25.4 6.7 25.4 10.0C25.4 12.8 23.4 14.7 19.6 15.2C24.2 15.7 26.6 17.9 26.6 21.4C26.6 25.3 23.6 27.4 18.0 27.4H5.6V26.2C8.0 26.0 9.0 25.1 9.0 22.9V9.1C9.0 6.9 8.0 6.0 5.6 5.8V4.6ZM14.2 6.0V14.5H16.6C19.2 14.5 20.5 13.0 20.5 10.2C20.5 7.4 19.2 6.0 16.5 6.0H14.2ZM14.2 15.9V26.0H17.2C20.2 26.0 21.6 24.4 21.6 21.0C21.6 17.6 20.0 15.9 16.9 15.9H14.2Z" />
</svg>`;

export async function mountPill(): Promise<void> {
  document.documentElement.classList.add("pill-mode");
  document.body.classList.add("pill-mode");
  document.body.innerHTML = `
    <button type="button" id="pill" class="phase-idle" aria-label="Toggle dictation" aria-pressed="false" title="Brevox — click to toggle, Esc to cancel">
      ${MONOGRAM_B_SVG}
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
