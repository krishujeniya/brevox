// Pill UI: tiny always-on-top status indicator, non-focusable.
// Click toggles dictation; shows phase color + partial transcript.

import { invoke, listen, isTauri } from "./api.js";
import type { DaemonSnapshot } from "./types.js";

export async function mountPill(): Promise<void> {
  document.body.innerHTML = `
    <div id="pill" class="phase-idle" role="status" aria-live="polite">
      <span id="dot" class="dot"></span>
      <span id="label">Brevox</span>
      <span id="partial"></span>
    </div>`;

  const pill = document.getElementById("pill")!;
  const label = document.getElementById("label")!;
  const partial = document.getElementById("partial")!;

  function render(s: DaemonSnapshot): void {
    pill.className = `phase-${s.phase}`;
    label.textContent =
      s.phase === "recording" ? "Recording" :
      s.phase === "processing" ? "Processing" :
      s.phase === "error" ? "Error" : "Brevox";
    partial.textContent = s.phase === "recording" ? s.partial : (s.error ?? "");
    partial.title = s.error ?? "";
    pill.title = s.error ?? `mode: ${s.mode}`;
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
  }
}
