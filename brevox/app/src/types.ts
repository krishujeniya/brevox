// Shared types mirroring the Rust serde payloads.

export interface DaemonSnapshot {
  phase: "idle" | "recording" | "processing" | "error";
  mode: string;
  partial: string;
  error: string | null;
}

export interface Mode {
  slug: string;
  name: string;
  suffix: string;
  uses_stage2: boolean;
}

export interface AppConfig {
  active_mode?: string | null;
  custom_vocabulary: string[];
  auto_paste?: boolean | null;
  clipboard_restore?: boolean | null;
  history_enabled?: boolean | null;
  per_app_overrides: Record<string, string>;
  hotkey?: string | null;
  live_model?: string | null;
  batch_model?: string | null;
  architect_model?: string | null;
  custom_modes: Mode[];
  language_codes: string[];
  include_window_title?: boolean | null;
}

export interface HistoryEntry {
  timestamp: string;
  mode: string;
  text: string;
}

export interface SettingsView {
  config: AppConfig;
  has_api_key: boolean;
  modes: Mode[];
  history: HistoryEntry[];
  diagnose: DiagnoseReport | null;
  available_models: string[] | null;
}

export interface DiagnoseReport {
  session_type: string;
  desktop: string;
  wlroots_hint: boolean;
  tools: { wtype: boolean; ydotool: boolean; xdotool: boolean; enigo_wayland_safe: boolean };
  uinput: { present: boolean; writable: boolean; fix: string | null };
  portal: { xdg_desktop_portal: boolean; global_shortcuts_likely: boolean };
  microphone: { default_device: string | null; note: string };
  paste_path: { ok: boolean; detail: string };
  hotkey_path: { ok: boolean; detail: string };
  gemini_reachable: boolean;
  notes: string[];
}
