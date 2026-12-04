// First-run wizard: 3 steps — welcome, API key, done.
// Shown automatically when no key is in the keychain.

import { invoke } from "./api.js";

export async function mountWizard(): Promise<void> {
  let step = 0;

  document.body.innerHTML = `
  <main id="wizard">
    <div class="steps"><span class="step-dot" data-step="0"></span><span class="step-dot" data-step="1"></span><span class="step-dot" data-step="2"></span></div>
    <div id="wizard-body"></div>
  </main>`;

  const body = document.getElementById("wizard-body")!;

  function paint(stepIdx: number): void {
    document.querySelectorAll(".step-dot").forEach((d, i) => {
      d.classList.toggle("active", i === stepIdx);
      d.classList.toggle("done", i < stepIdx);
    });
  }

  function render(): void {
    paint(step);
    if (step === 0) {
      body.innerHTML = `
        <h1>Welcome to Brevox</h1>
        <p>Hold <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Space</kbd>, speak, release — a structured prompt lands in whatever app has focus.</p>
        <p class="muted">BYOK: your audio goes to Google Gemini only while you dictate. Nothing is stored locally except the last 20 results (optional).</p>
        <button id="w-next" class="primary">Get started</button>`;
      body.querySelector("#w-next")!.addEventListener("click", () => { step = 1; render(); });
    } else if (step === 1) {
      body.innerHTML = `
        <h1>Gemini API key</h1>
        <p>Create a key at Google AI Studio, then paste it here. It's stored in your OS keychain — never in a file.</p>
        <input id="w-key" type="password" placeholder="AIza…" autocomplete="off" />
        <p id="w-msg" class="msg"></p>
        <div class="row">
          <button id="w-back" class="ghost">Back</button>
          <button id="w-save" class="primary">Save &amp; test</button>
        </div>`;
      body.querySelector("#w-back")!.addEventListener("click", () => { step = 0; render(); });
      body.querySelector("#w-save")!.addEventListener("click", async () => {
        const key = (body.querySelector("#w-key") as HTMLInputElement).value.trim();
        const msg = body.querySelector("#w-msg") as HTMLElement;
        if (!key) { msg.textContent = "Paste a key first."; msg.className = "msg err"; return; }
        msg.textContent = "Saving…"; msg.className = "msg";
        try {
          await invoke("set_api_key", { key });
          const ok = await invoke<boolean>("validate_api_key", { key });
          if (!ok) { msg.textContent = "Saved, but Gemini rejected the key — check it and re-test in Settings."; msg.className = "msg err"; return; }
          step = 2; render();
        } catch (e) {
          msg.textContent = String(e); msg.className = "msg err";
        }
      });
    } else {
      body.innerHTML = `
        <h1>You're set</h1>
        <p>Press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Space</kbd> anywhere and start talking. The pill shows live transcription; release to paste.</p>
        <p class="muted">Right-click the pill to cancel. Tray icon → Settings for modes, vocabulary, and diagnostics.</p>
        <button id="w-done" class="primary">Done</button>`;
      body.querySelector("#w-done")!.addEventListener("click", () => {
        void invoke("plugin:window|close").catch(() => window.close());
      });
    }
  }

  render();
}
