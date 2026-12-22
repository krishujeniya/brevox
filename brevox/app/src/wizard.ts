// First-run wizard: welcome → API key → environment health →
// 20 s test dictation → done. Shown when no key is in the keychain.

import { invoke, listen } from "./api.js";
import type { DaemonSnapshot, DiagnoseReport } from "./types.js";

const TEST_SECONDS = 20;

export async function mountWizard(): Promise<void> {
  document.body.classList.add("panel-mode");
  const TOTAL = 5;
  let step = 0;
  let testTimer: number | null = null;
  let unlistenTest: (() => void) | null = null;

  document.body.innerHTML = `
  <main id="wizard">
    <div class="steps">${Array.from({ length: TOTAL }, (_, i) => `<span class="step-dot" data-step="${i}"></span>`).join("")}</div>
    <div id="wizard-body"></div>
  </main>`;

  const body = document.getElementById("wizard-body")!;

  function paint(stepIdx: number): void {
    document.querySelectorAll(".step-dot").forEach((d, i) => {
      d.classList.toggle("active", i === stepIdx);
      d.classList.toggle("done", i < stepIdx);
    });
  }

  function goto(n: number): void {
    step = n;
    paint(step);
    render();
  }

  async function runEnvHealth(): Promise<void> {
    const host = body.querySelector("#w-health") as HTMLElement;
    host.innerHTML = `<p class="muted">Checking environment…</p>`;
    try {
      const report = await invoke<DiagnoseReport>("run_diagnostics");
      const rows: string[] = [];
      const mark = (ok: boolean) => (ok ? "✓" : "✗");
      rows.push(`<tr><td>Session</td><td>${esc(report.session_type)} · ${esc(report.desktop)}${report.wlroots_hint ? " (wlroots)" : ""}</td></tr>`);
      rows.push(`<tr><td>Microphone</td><td>${esc(report.microphone.default_device ?? "none detected")} — ${esc(report.microphone.note)}</td></tr>`);
      rows.push(`<tr><td>Paste</td><td>${mark(report.paste_path.ok)} — ${esc(report.paste_path.detail)}</td></tr>`);
      rows.push(`<tr><td>Hotkey</td><td>${mark(report.hotkey_path.ok)} — ${esc(report.hotkey_path.detail)}</td></tr>`);
      if (report.session_type === "wayland") {
        rows.push(`<tr><td>uinput</td><td>${report.uinput.present ? (report.uinput.writable ? "writable" : "not writable") : "absent"}${report.uinput.fix ? ` — ${esc(report.uinput.fix)}` : ""}</td></tr>`);
        rows.push(`<tr><td>Portal</td><td>xdg-desktop-portal ${mark(report.portal.xdg_desktop_portal)} · global shortcuts ${mark(report.portal.global_shortcuts_likely)}</td></tr>`);
      }
      rows.push(`<tr><td>Gemini API</td><td>${mark(report.gemini_reachable)}</td></tr>`);
      const notes = report.notes.length
        ? `<ul class="notes">${report.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`
        : "";
      host.innerHTML = `<table class="health">${rows.join("")}</table>${notes}
        <p class="muted">Warnings above are usually fixable in Settings → Wayland / session health.</p>`;
    } catch (e) {
      host.innerHTML = `<p class="msg err">Diagnostics failed: ${esc(String(e))}</p>`;
    }
  }

  function startTestDictation(): void {
    void invoke("toggle_dictation").catch(() => undefined);
    let remaining = TEST_SECONDS;
    const status = body.querySelector("#w-test-status") as HTMLElement;
    const btn = body.querySelector("#w-test-stop") as HTMLButtonElement;
    const startBtn = body.querySelector("#w-test-start") as HTMLButtonElement;
    btn.disabled = false;
    startBtn.disabled = true;
    status.textContent = `Recording — speak now. ${remaining}s`;
    status.className = "msg";
    testTimer = window.setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        status.textContent = `Recording — speak now. ${remaining}s`;
      } else {
        if (testTimer) window.clearInterval(testTimer);
        testTimer = null;
        void invoke("stop_dictation").catch(() => undefined);
        status.textContent = "Processing — your prompt will paste into this window shortly.";
        status.className = "msg ok";
        btn.disabled = true;
      }
    }, 1000);
  }

  function cancelTest(): void {
    if (testTimer) { window.clearInterval(testTimer); testTimer = null; }
    if (unlistenTest) { unlistenTest(); unlistenTest = null; }
    void invoke("cancel_dictation").catch(() => undefined);
  }

  const cleanupOnClose = () => {
    if (testTimer) { window.clearInterval(testTimer); testTimer = null; }
    if (unlistenTest) { unlistenTest(); unlistenTest = null; }
  };
  window.addEventListener("pagehide", cleanupOnClose, { once: true });
  window.addEventListener("beforeunload", cleanupOnClose, { once: true });

  function render(): void {
    if (step === 0) {
      body.innerHTML = `
        <h1>Welcome to Brevox</h1>
        <p>Press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Space</kbd> to start, speak, press again to stop — a structured prompt lands in whatever app has focus.</p>
        <p class="muted">BYOK: your audio goes to Google Gemini only while you dictate. Nothing is stored locally except the last 20 results (optional).</p>
        <button id="w-next" class="primary">Get started</button>`;
      body.querySelector("#w-next")!.addEventListener("click", () => goto(1));
    } else if (step === 1) {
      body.innerHTML = `
        <h1>Gemini API key</h1>
        <p>Create a key at Google AI Studio, then paste it here. It's stored in your OS keychain — never in a file.</p>
        <label class="sr-only" for="w-key">Gemini API key</label>
        <input id="w-key" type="password" placeholder="AIza…" autocomplete="off" />
        <p id="w-msg" class="msg" role="status" aria-live="polite"></p>
        <div class="row">
          <button id="w-back" class="ghost">Back</button>
          <button id="w-save" class="primary">Save &amp; test</button>
        </div>`;
      body.querySelector("#w-back")!.addEventListener("click", () => goto(0));
      body.querySelector("#w-save")!.addEventListener("click", async () => {
        const key = (body.querySelector("#w-key") as HTMLInputElement).value.trim();
        const msg = body.querySelector("#w-msg") as HTMLElement;
        if (!key) { msg.textContent = "Paste a key first."; msg.className = "msg err"; return; }
        msg.textContent = "Saving…"; msg.className = "msg";
        try {
          await invoke("set_api_key", { key });
          const ok = await invoke<boolean>("validate_api_key", { key });
          if (!ok) { msg.textContent = "Saved, but Gemini rejected the key — check it and retry."; msg.className = "msg err"; return; }
          goto(2);
        } catch (e) {
          msg.textContent = String(e); msg.className = "msg err";
        }
      });
    } else if (step === 2) {
      body.innerHTML = `
        <h1>Environment check</h1>
        <p>Verifying session type, microphone, paste tools and portal support.</p>
        <div id="w-health"></div>
        <div class="row">
          <button id="w-back" class="ghost">Back</button>
          <button id="w-next" class="primary">Continue</button>
        </div>`;
      body.querySelector("#w-back")!.addEventListener("click", () => goto(1));
      body.querySelector("#w-next")!.addEventListener("click", () => goto(3));
      void runEnvHealth();
    } else if (step === 3) {
      body.innerHTML = `
        <h1>Test dictation</h1>
        <p>Let's verify the full loop — record up to ${TEST_SECONDS} seconds, then Brevox transcribes and pastes the result right here.</p>
        <p id="w-test-status" class="msg muted" role="status" aria-live="polite">Not started.</p>
        <div class="row">
          <button id="w-test-start" class="primary">Start test (${TEST_SECONDS}s)</button>
          <button id="w-test-stop" class="ghost" disabled>Stop early</button>
        </div>
        <div class="row">
          <button id="w-back" class="ghost">Back</button>
          <button id="w-next" class="primary">Skip → Done</button>
        </div>`;
      body.querySelector("#w-back")!.addEventListener("click", () => { cancelTest(); goto(2); });
      body.querySelector("#w-next")!.addEventListener("click", () => { cancelTest(); goto(4); });
      body.querySelector("#w-test-start")!.addEventListener("click", startTestDictation);
      body.querySelector("#w-test-stop")!.addEventListener("click", () => {
        if (testTimer) { window.clearInterval(testTimer); testTimer = null; }
        void invoke("stop_dictation").catch(() => undefined);
        const status = body.querySelector("#w-test-status") as HTMLElement;
        status.textContent = "Processing — result will paste shortly.";
        status.className = "msg ok";
        (body.querySelector("#w-test-stop") as HTMLButtonElement).disabled = true;
      });
      // Watch phase so UI reflects processing/idle transitions; tear down on exit.
      if (unlistenTest) { unlistenTest(); unlistenTest = null; }
      void listen<DaemonSnapshot>("brevox://state", (s) => {
        if (!body.querySelector("#w-test-status")) return;
        const status = body.querySelector("#w-test-status") as HTMLElement;
        if (s.phase === "processing") status.textContent = "Processing…";
        if (s.phase === "idle" && !testTimer) {
          status.textContent = "Done — check the pasted result above. If nothing pasted, check Settings → diagnostics.";
          status.className = "msg ok";
        }
        if (s.phase === "error") {
          status.textContent = `Error: ${s.error ?? "unknown"}`;
          status.className = "msg err";
        }
      }).then((fn) => {
        if (step === 3) {
          unlistenTest = fn;
        } else {
          fn();
        }
      });
    } else {
      body.innerHTML = `
        <h1>You're set</h1>
        <p>Press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Space</kbd> anywhere to start and again to stop. Hover the top-center pill for live status, or press <kbd>Esc</kbd> while recording to cancel.</p>
        <p class="muted">Tray icon → Mode for prompt modes, History for last 20 results, Settings for models, hotkey and diagnostics.</p>
        <button id="w-done" class="primary">Done</button>`;
      body.querySelector("#w-done")!.addEventListener("click", () => {
        void invoke("plugin:window|close").catch(() => window.close());
      });
    }
  }

  paint(step);
  render();
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
