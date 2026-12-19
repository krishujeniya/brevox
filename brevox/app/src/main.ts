// Brevox desktop app UI entry — routes by Tauri window label.
// "pill" is the default; "settings" and "wizard" are on-demand windows.

import { isTauri, listen, windowLabel } from "./api.js";
import { mountPill } from "./pill.js";
import { mountSettings } from "./settings.js";
import { mountWizard } from "./wizard.js";
import type { DaemonSnapshot } from "./types.js";

async function main(): Promise<void> {
  if (!isTauri()) {
    // Browser/dev fallback: render shell without touching Tauri internals.
    document.body.classList.add("panel-mode");
    document.body.innerHTML = `<main id="app"><h1>Brevox</h1><p>dev mode — run inside Tauri</p></main>`;
    return;
  }

  const label = windowLabel();
  if (label === "settings") {
    await mountSettings();
  } else if (label === "wizard") {
    await mountWizard();
  } else {
    await mountPill();
  }
}

// Shared state subscription for non-pill windows that care about phase.
export function onState(cb: (s: DaemonSnapshot) => void): void {
  void listen<DaemonSnapshot>("brevox://state", cb);
}

void main();
