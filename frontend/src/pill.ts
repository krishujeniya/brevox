// Pill UI: tiny always-on-top status indicator, non-focusable.
// Click toggles dictation; shows phase color + mode badge + partial transcript.
// Esc-cancel is handled globally (registered only while recording).

import { invoke, listen, isTauri } from "./api.js";
import type { DaemonSnapshot } from "./types.js";

const WAVE_BARS = 5;

export async function mountPill(): Promise<void> {
  const bars = Array.from({ length: WAVE_BARS }, () => `<i></i>`).join("");
  document.body.innerHTML = `
    <div id="pill" class="phase-idle" role="status" aria-live="polite">
      <span id="dot" class="dot"></span>
      <span id="wave" class="wave" aria-hidden="true">${bars}</span>
      <span id="badge" class="badge-mode"></span>
      <span id="label">Brevox</span>
      <span id="partial"></span>
    </div>`;

  const pill = document.getElementById("pill")!;
  const label = document.getElementById("label")!;
  const partial = document.getElementById("partial")!;
  const badge = document.getElementById("badge")!;

  let lastSnap: DaemonSnapshot | null = null;
  let noticeTimer: number | null = null;

  function render(s: DaemonSnapshot): void {
    lastSnap = s;
    pill.className = `phase-${s.phase}`;
    label.textContent =
      s.phase === "recording" ? "Recording" :
      s.phase === "processing" ? "Processing" :
      s.phase === "error" ? "Error" : "Brevox";
    partial.textContent = s.phase === "recording" ? s.partial : (s.error ?? "");
    partial.title = s.error ?? "";
    pill.title = s.error ?? `mode: ${s.mode} — click to toggle, Esc to cancel`;
    badge.textContent = s.mode;
    badge.style.display = s.phase === "idle" ? "none" : "";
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
      partial.textContent = n.message;
      partial.title = n.message;
      pill.classList.add("phase-error");
      noticeTimer = window.setTimeout(() => {
        noticeTimer = null;
        pill.classList.remove("phase-error");
        if (lastSnap) render(lastSnap);
      }, 6000);
    });
  }
}
