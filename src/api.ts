// Minimal typed bridge over window.__TAURI_INTERNALS__ — no npm deps.
// Tauri v2 injects invoke/transformCallback/metadata into every webview.

interface TauriInternals {
  invoke(cmd: string, args?: Record<string, unknown>): Promise<unknown>;
  transformCallback(cb: (...args: unknown[]) => void, once?: boolean): number;
  unregisterCallback(id: number): void;
  metadata?: {
    currentWindow?: { label?: string };
    currentWebview?: { label?: string };
  };
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: TauriInternals;
  }
}

function internals(): TauriInternals {
  const t = window.__TAURI_INTERNALS__;
  if (!t) throw new Error("not running inside Tauri");
  return t;
}

/** Invoke a Rust command. */
export async function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  return (await internals().invoke(cmd, args)) as T;
}

interface RawEvent {
  event: string;
  payload?: unknown;
}

/**
 * Listen for a Tauri event. Payloads arrive JSON-encoded; we parse when
 * possible and pass the decoded value to `cb`. Returns an unlisten fn.
 */
export async function listen<T>(event: string, cb: (payload: T) => void): Promise<() => void> {
  const t = internals();
  const handlerId = t.transformCallback((raw: unknown) => {
    const ev = raw as RawEvent;
    let payload: unknown = ev?.payload;
    if (typeof payload === "string") {
      try {
        payload = JSON.parse(payload);
      } catch {
        /* leave as string */
      }
    }
    cb(payload as T);
  });
  const eventId = (await t.invoke("plugin:event|listen", {
    event,
    target: { kind: "Any" },
    handler: handlerId,
  })) as number;
  return async () => {
    try {
      await t.invoke("plugin:event|unlisten", { event, eventId });
    } finally {
      t.unregisterCallback(handlerId);
    }
  };
}

/** Label of the window this script runs in ("pill" | "settings" | "wizard"). */
export function windowLabel(): string {
  return internals().metadata?.currentWindow?.label ?? "pill";
}

/** True when running inside the Tauri webview (vs. plain browser dev). */
export function isTauri(): boolean {
  return typeof window !== "undefined" && !!window.__TAURI_INTERNALS__;
}
