// Brevox frontend entry — vanilla TS, no frameworks.
// Phase 1 stub: renders status only. Pill/settings/wizard land in phase 4.

type DaemonState = "idle" | "recording" | "processing" | "error";

function setStatus(state: DaemonState): void {
  const el = document.getElementById("status");
  if (el) el.textContent = state;
}

setStatus("idle");
