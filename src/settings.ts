// Settings window: mode picker, API key, toggles, vocabulary, history,
// diagnostics. All state round-trips through Tauri commands.

import { invoke } from "./api.js";
import type { AppConfig, SettingsView } from "./types.js";

export async function mountSettings(): Promise<void> {
  const view = await invoke<SettingsView>("get_settings");
  const cfg = view.config;

  document.body.innerHTML = `
  <main id="settings">
    <header>
      <h1>Brevox Settings</h1>
      <button id="close" class="ghost">Close</button>
    </header>

    <section>
      <h2>API Key</h2>
      <div class="row">
        <span id="key-status" class="badge ${view.has_api_key ? "ok" : "warn"}">
          ${view.has_api_key ? "Key configured" : "No key — wizard needed"}
        </span>
        <button id="clear-key" class="ghost">Clear</button>
      </div>
      <div class="row">
        <input id="key-input" type="password" placeholder="Paste Gemini API key" autocomplete="off" />
        <button id="save-key">Save</button>
        <button id="test-key" class="ghost">Test</button>
      </div>
      <p id="key-msg" class="msg"></p>
    </section>

    <section>
      <h2>Mode</h2>
      <div id="modes" class="mode-list"></div>
    </section>

    <section>
      <h2>Behavior</h2>
      <label class="check"><input type="checkbox" id="auto-paste" ${cfg.auto_paste !== false ? "checked" : ""}/> Auto-paste result</label>
      <label class="check"><input type="checkbox" id="clip-restore" ${cfg.clipboard_restore !== false ? "checked" : ""}/> Restore clipboard after paste</label>
      <label class="check"><input type="checkbox" id="history" ${cfg.history_enabled !== false ? "checked" : ""}/> Keep local history (last 20)</label>
    </section>

    <section>
      <h2>Custom vocabulary</h2>
      <textarea id="vocab" rows="3" placeholder="One term per line — names, flags, jargon">${cfg.custom_vocabulary.join("\n")}</textarea>
    </section>

    <section>
      <h2>History</h2>
      <div id="history" class="history"></div>
    </section>

    <section>
      <h2>Diagnostics</h2>
      <pre id="diag" class="diag">${view.diagnose ? JSON.stringify(view.diagnose, null, 2) : "…"}</pre>
      <button id="rerun-diag" class="ghost">Re-run</button>
    </section>
  </main>`;

  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

  $("close").addEventListener("click", () => {
    void invoke("plugin:window|close").catch(() => window.close());
  });

  // ---- API key ----
  $("save-key").addEventListener("click", async () => {
    const key = ($("key-input") as HTMLInputElement).value;
    const msg = $("key-msg");
    try {
      await invoke("set_api_key", { key });
      msg.textContent = "Saved.";
      msg.className = "msg ok";
      $("key-status").textContent = "Key configured";
      $("key-status").className = "badge ok";
    } catch (e) {
      msg.textContent = String(e);
      msg.className = "msg err";
    }
  });

  $("test-key").addEventListener("click", async () => {
    const key = ($("key-input") as HTMLInputElement).value;
    const msg = $("key-msg");
    msg.textContent = "Testing…";
    try {
      const ok = await invoke<boolean>("validate_api_key", { key });
      msg.textContent = ok ? "Key is valid." : "Key rejected by Gemini.";
      msg.className = ok ? "msg ok" : "msg err";
    } catch (e) {
      msg.textContent = String(e);
      msg.className = "msg err";
    }
  });

  $("clear-key").addEventListener("click", async () => {
    await invoke("clear_api_key");
    $("key-status").textContent = "No key — wizard needed";
    $("key-status").className = "badge warn";
  });

  // ---- Modes ----
  const modesEl = $("modes");
  for (const m of view.modes) {
    const btn = document.createElement("button");
    btn.className = "mode-btn" + (cfg.active_mode === m.slug ? " active" : "");
    btn.textContent = m.name;
    btn.dataset.slug = m.slug;
    btn.addEventListener("click", async () => {
      await invoke("set_mode", { slug: m.slug });
      modesEl.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
    });
    modesEl.appendChild(btn);
  }

  // ---- Behavior + vocab -> save_config ----
  async function persist(): Promise<void> {
    const next: AppConfig = {
      ...cfg,
      auto_paste: ($("auto-paste") as HTMLInputElement).checked,
      clipboard_restore: ($("clip-restore") as HTMLInputElement).checked,
      history_enabled: ($("history") as HTMLInputElement).checked,
      custom_vocabulary: ($("vocab") as HTMLTextAreaElement).value
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
    };
    await invoke("save_settings", { config: next });
    Object.assign(cfg, next);
  }
  for (const id of ["auto-paste", "clip-restore", "history", "vocab"]) {
    $(id).addEventListener("change", () => void persist());
  }

  // ---- History ----
  const histEl = $("history");
  if (view.history.length === 0) {
    histEl.innerHTML = `<p class="muted">No history yet.</p>`;
  } else {
    for (const h of view.history) {
      const item = document.createElement("div");
      item.className = "hist-item";
      item.innerHTML = `<div class="hist-meta">${escapeHtml(h.timestamp)} · ${escapeHtml(h.mode)}</div><div>${escapeHtml(h.text)}</div>`;
      histEl.appendChild(item);
    }
  }

  // ---- Diagnostics ----
  $("rerun-diag").addEventListener("click", async () => {
    const d = await invoke<SettingsView["diagnose"] extends infer T ? T : never>("run_diagnostics");
    $("diag").textContent = JSON.stringify(d, null, 2);
  });
  if (view.diagnose) $("diag").textContent = JSON.stringify(view.diagnose, null, 2);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
