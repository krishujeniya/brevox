// Settings window: API key, mode picker + custom modes, model pickers,
// hotkey editor, behavior toggles, vocabulary, history, Wayland health.

import { invoke } from "./api.js";
import type { AppConfig, Mode, SettingsView } from "./types.js";

export async function mountSettings(): Promise<void> {
  document.body.classList.add("panel-mode");
  const view = await invoke<SettingsView>("get_settings");
  const cfg = view.config;
  cfg.custom_modes = cfg.custom_modes ?? [];
  cfg.language_codes = cfg.language_codes ?? [];

  // Live model list: startup cache first, then on-demand fetch.
  let models = view.available_models ?? [];
  if (models.length === 0 && view.has_api_key) {
    try {
      models = await invoke<string[]>("fetch_models");
    } catch {
      models = [];
    }
  }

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
        <label class="sr-only" for="key-input">Gemini API key</label>
        <input id="key-input" type="password" placeholder="Paste Gemini API key" autocomplete="off" />
        <button id="save-key">Save</button>
        <button id="test-key" class="ghost">Test</button>
      </div>
      <p id="key-msg" class="msg" role="status" aria-live="polite"></p>
    </section>

    <section>
      <h2>Mode</h2>
      <div id="modes" class="mode-list" role="group" aria-label="Prompt modes"></div>
      <p id="mode-msg" class="msg" role="status" aria-live="polite"></p>
      <h3>Custom modes</h3>
      <div id="custom-modes"></div>
      <div class="row">
        <label class="sr-only" for="cm-name">Custom mode name</label>
        <input id="cm-name" placeholder="Name (e.g. PR Description)" />
        <label class="sr-only" for="cm-slug">Custom mode slug</label>
        <input id="cm-slug" placeholder="slug (e.g. pr-desc)" />
      </div>
      <label class="sr-only" for="cm-suffix">Custom mode prompt suffix</label>
      <textarea id="cm-suffix" rows="2" placeholder="Stage 2 prompt suffix — how to restructure the transcript"></textarea>
      <div class="row">
        <button id="cm-add" class="ghost">Add mode</button>
        <span id="cm-msg" class="msg" role="status" aria-live="polite"></span>
      </div>
    </section>

    <section>
      <h2>Models</h2>
      <p class="muted">Leave on default to use Brevox's tested IDs. Pick from your key's available models or type a custom ID.</p>
      ${modelSelect("live_model", "Live transcription (Stage 1)", cfg.live_model, models)}
      ${modelSelect("batch_model", "Batch transcription (fallback)", cfg.batch_model, models)}
      ${modelSelect("architect_model", "Prompt structuring (Stage 2)", cfg.architect_model, models)}
    </section>

    <section>
      <h2>Hotkey</h2>
      <div class="row">
        <label class="sr-only" for="hotkey">Global dictation hotkey</label>
        <input id="hotkey" type="text" placeholder="ctrl+shift+space" value="${escapeHtml(cfg.hotkey ?? "ctrl+shift+space")}" />
        <button id="save-hotkey">Apply</button>
      </div>
      <p id="hotkey-msg" class="msg muted" role="status" aria-live="polite">Tauri accelerator syntax, e.g. <code>ctrl+shift+d</code>, <code>alt+space</code>.</p>
    </section>

    <section>
      <h2>Behavior</h2>
      <label class="check"><input type="checkbox" id="auto-paste" ${cfg.auto_paste !== false ? "checked" : ""}/> Auto-paste result</label>
      <label class="check"><input type="checkbox" id="clip-restore" ${cfg.clipboard_restore !== false ? "checked" : ""}/> Restore clipboard after paste</label>
      <label class="check"><input type="checkbox" id="history" ${cfg.history_enabled !== false ? "checked" : ""}/> Keep local history (last 20)</label>
      <label class="check"><input type="checkbox" id="include-title" ${cfg.include_window_title === true ? "checked" : ""}/> Include active window title in Stage 2 context</label>
      <p id="behavior-msg" class="msg" role="status" aria-live="polite"></p>
    </section>

    <section>
      <h2>Speech languages</h2>
      <label class="field" for="lang-codes"><span>BCP-47 hints (comma-separated, leave blank for auto-detect)</span>
        <input id="lang-codes" type="text" placeholder="e.g. en, hi, de" value="${escapeHtml(cfg.language_codes.join(", "))}" />
      </label>
    </section>

    <section>
      <h2>Custom vocabulary</h2>
      <label class="sr-only" for="vocab">Custom vocabulary terms, one per line</label>
      <textarea id="vocab" rows="3" placeholder="One term per line — names, flags, jargon">${escapeHtml(cfg.custom_vocabulary.join("\n"))}</textarea>
    </section>

    <section>
      <h2>Wayland / session health</h2>
      <div id="health">${view.diagnose ? renderHealth(view.diagnose) : "…"}</div>
      <button id="rerun-diag" class="ghost">Re-run diagnostics</button>
    </section>

    <section>
      <h2>History</h2>
      <div id="history-list" class="history"></div>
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

  // ---- Modes (built-in + custom) ----
  const BUILTIN_SLUGS = ["architect", "cli-agent", "bug-report", "clean-dictation"];
  const modesEl = $("modes");
  function paintModes(): void {
    modesEl.innerHTML = "";
    // Rebuild from builtins + current custom_modes so removals don't linger.
    const all = [
      ...view.modes.filter((m) => BUILTIN_SLUGS.includes(m.slug)),
      ...cfg.custom_modes,
    ];
    for (const m of all) {
      const btn = document.createElement("button");
      const active = cfg.active_mode === m.slug;
      btn.className = "mode-btn" + (active ? " active" : "");
      btn.textContent = m.name;
      btn.dataset.slug = m.slug;
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.title = m.suffix || "clean dictation (no Stage 2)";
      btn.addEventListener("click", async () => {
        const slug = btn.dataset.slug!;
        const msg = $("mode-msg");
        try {
          await invoke("set_mode", { slug });
          cfg.active_mode = slug;
          modesEl.querySelectorAll(".mode-btn").forEach((b) => {
            b.classList.remove("active");
            b.setAttribute("aria-pressed", "false");
          });
          btn.classList.add("active");
          btn.setAttribute("aria-pressed", "true");
          msg.textContent = "";
          msg.className = "msg";
        } catch (e) {
          msg.textContent = String(e);
          msg.className = "msg err";
        }
      });
      modesEl.appendChild(btn);
    }
  }
  paintModes();

  // ---- Custom modes editor ----
  function paintCustomModes(): void {
    const el = $("custom-modes");
    el.innerHTML = "";
    for (const m of cfg.custom_modes) {
      const row = document.createElement("div");
      row.className = "cm-row";
      row.innerHTML = `<span class="cm-name">${escapeHtml(m.name)}</span>
        <code>${escapeHtml(m.slug)}</code>
        <button class="ghost cm-del" data-slug="${escapeHtml(m.slug)}">Remove</button>`;
      row.querySelector(".cm-del")!.addEventListener("click", async () => {
        cfg.custom_modes = cfg.custom_modes.filter((c) => c.slug !== m.slug);
        view.modes = view.modes.filter((v) => v.slug !== m.slug);
        if (cfg.active_mode === m.slug) cfg.active_mode = null;
        await invoke("save_settings", { config: cfg });
        paintCustomModes();
        paintModes();
      });
      el.appendChild(row);
    }
  }
  paintCustomModes();

  $("cm-add").addEventListener("click", async () => {
    const name = ($("cm-name") as HTMLInputElement).value.trim();
    const slug = ($("cm-slug") as HTMLInputElement).value.trim().toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
    const suffix = ($("cm-suffix") as HTMLTextAreaElement).value.trim();
    const msg = $("cm-msg");
    if (!name || !slug || !suffix) { msg.textContent = "Name, slug and suffix required."; msg.className = "msg err"; return; }
    if (cfg.custom_modes.some((c) => c.slug === slug) || view.modes.some((m) => m.slug === slug && !cfg.custom_modes.some((c) => c.slug === m.slug))) {
      msg.textContent = "Slug already in use."; msg.className = "msg err"; return;
    }
    const mode: Mode = { slug, name, suffix, uses_stage2: true };
    cfg.custom_modes.push(mode);
    try {
      await invoke("save_settings", { config: cfg });
      view.modes.push(mode);
      ($("cm-name") as HTMLInputElement).value = "";
      ($("cm-slug") as HTMLInputElement).value = "";
      ($("cm-suffix") as HTMLTextAreaElement).value = "";
      msg.textContent = "Added."; msg.className = "msg ok";
      paintCustomModes();
      paintModes();
    } catch (e) {
      cfg.custom_modes.pop();
      msg.textContent = String(e); msg.className = "msg err";
    }
  });

  // ---- Model pickers ----
  for (const field of ["live_model", "batch_model", "architect_model"] as const) {
    $(field).addEventListener("change", async () => {
      const el = $(field) as HTMLInputElement;
      const val = el.value.trim() || null;
      cfg[field] = val;
      try {
        await invoke("save_settings", { config: cfg });
        el.classList.remove("invalid");
      } catch (e) {
        el.classList.add("invalid");
      }
    });
  }

  // ---- Hotkey ----
  $("save-hotkey").addEventListener("click", async () => {
    const hk = ($("hotkey") as HTMLInputElement).value.trim();
    const msg = $("hotkey-msg");
    try {
      await invoke("set_hotkey", { hotkey: hk });
      cfg.hotkey = hk;
      msg.textContent = "Hotkey updated.";
      msg.className = "msg ok";
    } catch (e) {
      msg.textContent = String(e);
      msg.className = "msg err";
    }
  });

  // ---- Behavior + languages + vocab -> save_config ----
  async function persist(): Promise<void> {
    const msg = $("behavior-msg");
    const next: AppConfig = {
      ...cfg,
      auto_paste: ($("auto-paste") as HTMLInputElement).checked,
      clipboard_restore: ($("clip-restore") as HTMLInputElement).checked,
      history_enabled: ($("history") as HTMLInputElement).checked,
      include_window_title: ($("include-title") as HTMLInputElement).checked,
      language_codes: ($("lang-codes") as HTMLInputElement).value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      custom_vocabulary: ($("vocab") as HTMLTextAreaElement).value
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
    };
    try {
      await invoke("save_settings", { config: next });
      Object.assign(cfg, next);
      msg.textContent = "Saved.";
      msg.className = "msg ok";
    } catch (e) {
      msg.textContent = String(e);
      msg.className = "msg err";
    }
  }
  for (const id of ["auto-paste", "clip-restore", "history", "include-title", "lang-codes", "vocab"]) {
    $(id).addEventListener("change", () => void persist());
  }

  // ---- History ----
  const histEl = $("history-list");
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
    try {
      const d = await invoke<NonNullable<SettingsView["diagnose"]>>("run_diagnostics");
      $("health").innerHTML = renderHealth(d);
    } catch (e) {
      $("health").innerHTML = `<p class="msg err">${escapeHtml(String(e))}</p>`;
    }
  });
}

function modelSelect(id: string, label: string, value: string | null | undefined, models: string[]): string {
  const list = models.length
    ? `<datalist id="dl-${id}">${models.map((m) => `<option value="${escapeHtml(m)}"></option>`).join("")}</datalist>`
    : "";
  return `
    <label class="field"><span>${escapeHtml(label)}</span>
      <input id="${id}" list="dl-${id}" placeholder="default" value="${escapeHtml(value ?? "")}" />
    </label>${list}`;
}

function renderHealth(d: NonNullable<SettingsView["diagnose"]>): string {
  const check = (ok: boolean) => `<span class="h-${ok ? "ok" : "bad"}">${ok ? "✓" : "✗"}</span>`;
  const rows = [
    `<tr><td>Session</td><td>${escapeHtml(d.session_type)} · ${escapeHtml(d.desktop)}${d.wlroots_hint ? " · wlroots" : ""}</td></tr>`,
    `<tr><td>Microphone</td><td>${escapeHtml(d.microphone.default_device ?? "none")} — ${escapeHtml(d.microphone.note)}</td></tr>`,
    `<tr><td>Paste</td><td>${check(d.paste_path.ok)} ${escapeHtml(d.paste_path.detail)}</td></tr>`,
    `<tr><td>Hotkey</td><td>${check(d.hotkey_path.ok)} ${escapeHtml(d.hotkey_path.detail)}</td></tr>`,
  ];
  if (d.session_type === "wayland") {
    rows.push(
      `<tr><td>uinput</td><td>${d.uinput.present ? `present${d.uinput.writable ? ", writable" : ", NOT writable"}` : "absent"}${d.uinput.fix ? ` — fix: ${escapeHtml(d.uinput.fix)}` : ""}</td></tr>`,
      `<tr><td>Portal</td><td>xdg-desktop-portal ${check(d.portal.xdg_desktop_portal)} · global shortcuts likely ${check(d.portal.global_shortcuts_likely)}</td></tr>`,
    );
  }
  rows.push(`<tr><td>Gemini</td><td>${check(d.gemini_reachable)}</td></tr>`);
  const notes = d.notes.length
    ? `<ul class="notes">${d.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}</ul>`
    : "";
  return `<table class="health">${rows.join("")}</table>${notes}`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
