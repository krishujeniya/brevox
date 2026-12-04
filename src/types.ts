// Shared types mirroring the Rust serde payloads.

export interface DaemonSnapshot {
  phase: "idle" | "recording" | "processing" | "error";
  mode: string;
  partial: string;
  error: string | null;
}

export interface AppConfig {
  active_mode?: string | null;
  custom_vocabulary: string[];
  auto_paste?: boolean | null;
  clipboard_restore?: boolean | null;
  history_enabled?: boolean | null;
  per_app_overrides: Record<string, string>;
}

export interface ModeView {
  slug: string;
  name: string;
}

export interface HistoryEntry {
  timestamp: string;
  mode: string;
  text: string;
}

export interface SettingsView {
  config: AppConfig;
  has_api_key: boolean;
  modes: ModeView[];
  history: HistoryEntry[];
  diagnose: DiagnoseReport | null;
}

export interface DiagnoseReport {
  session_type: string;
  desktop: string;
  wlroots_hint: boolean;
  tools: { wtype: boolean; ydotool: boolean; xdotool: boolean; enigo_wayland_safe: boolean };
  uinput: { present: boolean; writable: boolean; fix: string | null };
  portal: { xdg_desktop_portal: boolean; global_shortcuts_likely: boolean };
  microphone: { default_device: string | null; note: string };
  gemini_reachable: boolean;
  notes: string[];
}
