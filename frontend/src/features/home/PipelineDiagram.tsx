"use client";

import { useEffect, useState } from "react";
import {
  AudioLines,
  ClipboardPaste,
  Eraser,
  Globe,
  Keyboard,
  KeyRound,
  Layers,
  Radio,
  RefreshCcw,
  Sparkles,
} from "lucide-react";
import "./pipeline-diagram.css";

/* ViewBox units: stage is 1040 x 620. Node boxes are placed in this space and
   projected to percentages so the whole diagram scales with its column. */
const VB_W = 1040;
const VB_H = 620;
const pct = (v: number, of: number) => `${(v / of) * 100}%`;

type Tip = { title: string; body: string; chips: string[] };

type FlowNode = {
  id: string;
  idx: string;
  name: string;
  sub: string;
  accent: string;
  icon: LucideIcon;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  sup?: boolean;
  tipdown?: boolean;
  goal?: boolean;
  tip: Tip;
};

type LucideIcon = React.ComponentType<{
  size?: number | string;
  strokeWidth?: number | string;
  className?: string;
  "aria-hidden"?: boolean;
}>;

type Wire = { id: string; d: string; kind: "main" | "alt" | "svc" | "key" };

const NODES: readonly FlowNode[] = [
  {
    id: "hotkey",
    tipdown: true,
    idx: "01",
    name: "Global Hotkey",
    sub: "Ctrl+Shift+Space",
    accent: "#60a5fa",
    icon: Keyboard,
    x: 30, y: 70, w: 168, h: 120, z: 10,
    tip: {
      title: "Input · Global Shortcut",
      body: "tauri-plugin-global-shortcut captures the chord system-wide. Single-instance daemon; pill UI is focusable:false — dictation never steals focus. Esc cancels.",
      chips: ["Ctrl+Shift+Space", "Esc cancel", "single-instance"],
    },
  },
  {
    id: "mic",
    tipdown: true,
    idx: "02",
    name: "Mic Capture",
    sub: "cpal → 16 kHz PCM",
    accent: "#34d399",
    icon: AudioLines,
    x: 233, y: 70, w: 168, h: 120, z: 18,
    tip: {
      title: "Audio · cpal → rubato",
      body: "cpal mic capture, rubato sinc-resamples to 16 kHz mono s16le. 100 ms chunks (1,600 frames) feed a bounded 18.3 MiB RAM ring — 10-min cap. Audio never touches disk.",
      chips: ["16 kHz mono s16le", "100 ms chunks", "18.3 MiB RAM ring"],
    },
  },
  {
    id: "livews",
    tipdown: true,
    idx: "03",
    name: "Gemini Live WS",
    sub: "transcribe-live · SMART",
    accent: "#a78bfa",
    icon: Radio,
    x: 436, y: 70, w: 168, h: 120, z: 36,
    tip: {
      title: "Stage 1 · gemini-3.5-transcribe-live",
      body: "gemini-3.5-transcribe-live over WSS, audio/pcm;rate=16000, SMART mode + custom vocab. Hybrid VAD, 9-min rollover, cumulative transcript replaced.",
      chips: ["WSS · SMART mode", "hybrid VAD", "9-min rollover"],
    },
  },
  {
    id: "scrub",
    tipdown: true,
    idx: "04",
    name: "Secret Scrubber",
    sub: "masks secrets · local",
    accent: "#fbbf24",
    icon: Eraser,
    x: 639, y: 70, w: 168, h: 120, z: 14,
    tip: {
      title: "Secrets · local scrubber",
      body: "Masks API keys, bearer tokens, JWTs, PEM blocks and key=value secrets before Stage 2, and again on the final prompt before paste/history.",
      chips: ["pre-Stage 2", "pre-paste", "[REDACTED]"],
    },
  },
  {
    id: "architect",
    tipdown: true,
    idx: "05",
    name: "Stage-2 Engine",
    sub: "flash-lite → Markdown",
    accent: "#22d3ee",
    icon: Sparkles,
    x: 842, y: 70, w: 168, h: 120, z: 32,
    tip: {
      title: "Stage 2 · gemini-3.5-flash-lite",
      body: "gemini-3.5-flash-lite REST, thinking_level=minimal, no temperature/top_p/top_k, hard 400-token cap. Mode-shaped Markdown; original transcript appended.",
      chips: ["400-tok cap", "mode-shaped MD", "grounding prompt"],
    },
  },
  {
    id: "modes",
    idx: "06",
    name: "Prompt Modes",
    sub: "5 modes · tray switch",
    accent: "#f472b6",
    icon: Layers,
    x: 842, y: 430, w: 168, h: 120, z: 12,
    tip: {
      title: "Modes · 5 prompt shapes",
      body: "architect, cli-agent, bug-report use Stage 2; clean-dictation skips it and pastes the SMART transcript verbatim. Custom modes via config.toml; tray/settings switch.",
      chips: ["architect · cli · bug", "clean = no Stage 2", "custom modes"],
    },
  },
  {
    id: "paste",
    idx: "07",
    name: "Paste Engine",
    sub: "enigo · wtype · ydotool",
    accent: "#a3e635",
    icon: ClipboardPaste,
    goal: true,
    x: 639, y: 430, w: 168, h: 120, z: 22, sup: false,
    tip: {
      title: "Output · paste engine",
      body: "arboard save, write, paste chord, ~100 ms, clipboard restore. enigo on X11/macOS/Windows; wtype then ydotool on Wayland; terminals get Ctrl+Shift+V.",
      chips: ["clipboard restore", "wtype→ydotool", "terminal-aware"],
    },
  },
  {
    id: "batch",
    idx: "F1",
    name: "Batch Fallback",
    sub: "retry → batch PCM",
    accent: "#fb923c",
    icon: RefreshCcw,
    x: 435, y: 430, w: 170, h: 120, z: -18, sup: true,
    tip: {
      title: "Fallback · batch transcribe",
      body: "On WS failure: retry once, then drain the RAM ring into unary batch gemini-3.5-transcribe — ≤3 min PCM per request. Rejoins at the scrubber.",
      chips: ["retry once → batch", "≤3 min PCM", "rejoins @ scrub"],
    },
  },
  {
    id: "gemini",
    idx: "S1",
    name: "Gemini API",
    sub: "googleapis.com egress",
    accent: "#818cf8",
    icon: Globe,
    x: 245, y: 430, w: 175, h: 120, z: -30, sup: true,
    tip: {
      title: "Service · single allowlist host",
      body: "Sole network destination: generativelanguage.googleapis.com (WSS + REST). BYOK key read from the OS keychain per request. Zero telemetry.",
      chips: ["allowlist: 1 host", "BYOK per request", "zero telemetry"],
    },
  },
  {
    id: "keychain",
    idx: "S2",
    name: "OS Keychain",
    sub: "BYOK · keyring",
    accent: "#e879f9",
    icon: KeyRound,
    x: 30, y: 430, w: 170, h: 120, z: -36, sup: true,
    tip: {
      title: "Secrets · OS keychain",
      body: "API key lives in the OS keychain via keyring — GNOME Keyring, macOS Keychain, Windows Credential Manager. config.toml stays non-secret; history ≤ 20.",
      chips: ["keyring crate", "config.toml safe", "history ≤ 20"],
    },
  },
];

const WIRES: readonly Wire[] = [
  { id: "w-hotkey-mic", kind: "main", d: "M198,130 C212,124 220,136 233,130" },
  { id: "w-mic-live", kind: "main", d: "M401,130 C415,124 423,136 436,130" },
  { id: "w-live-scrub", kind: "main", d: "M604,130 C618,124 626,136 639,130" },
  { id: "w-scrub-arch", kind: "main", d: "M807,130 C821,124 829,136 842,130" },
  { id: "w-arch-modes", kind: "main", d: "M926,190 C934,270 918,350 926,430" },
  { id: "w-modes-paste", kind: "main", d: "M842,490 C828,498 814,482 807,490" },
  { id: "w-live-batch", kind: "alt", d: "M520,190 C520,270 522,350 520,430" },
  { id: "w-batch-scrub", kind: "alt", d: "M560,430 C640,352 700,262 723,190" },
  { id: "w-gemini-live", kind: "svc", d: "M310,430 C370,345 450,258 512,190" },
  { id: "w-gemini-arch", kind: "svc", d: "M390,430 C540,345 730,262 880,190" },
  { id: "w-key-gemini", kind: "key", d: "M200,490 C216,482 230,498 245,490" },
];

/* Single continuous spine path — wire segments plus the under-node hops —
   so one comet can travel the whole pipeline and land on the paste engine. */
const SPINE_PATH =
  "M198,130 C212,124 220,136 233,130 L401,130 C415,124 423,136 436,130 " +
  "L604,130 C618,124 626,136 639,130 L807,130 C821,124 829,136 842,130 " +
  "C880,165 905,178 926,190 C934,270 918,350 926,430 L926,490 " +
  "C890,500 858,484 842,490 C828,498 814,482 807,490";

const FALLBACK_PATH =
  "M520,190 C520,270 522,350 520,430 L560,430 C640,352 700,262 723,190";

/* Socket joints — every point where a wire meets a node edge. */
const PORTS: readonly { x: number; y: number; c: string }[] = [
  // main spine @ y=130
  ...[198, 233, 401, 436, 604, 639, 807, 842].map((x) => ({ x, y: 130, c: "#9db4ff" })),
  { x: 926, y: 190, c: "#9db4ff" },
  { x: 926, y: 430, c: "#9db4ff" },
  { x: 842, y: 490, c: "#9db4ff" },
  { x: 807, y: 490, c: "#9db4ff" },
  // fallback path
  { x: 520, y: 190, c: "#fbbf24" },
  { x: 520, y: 430, c: "#fbbf24" },
  { x: 560, y: 430, c: "#fbbf24" },
  { x: 723, y: 190, c: "#fbbf24" },
  // service egress
  { x: 310, y: 430, c: "#67e8f9" },
  { x: 512, y: 190, c: "#67e8f9" },
  { x: 390, y: 430, c: "#67e8f9" },
  { x: 880, y: 190, c: "#67e8f9" },
  // keychain link
  { x: 200, y: 490, c: "#e879f9" },
  { x: 245, y: 490, c: "#e879f9" },
];

const WIRE_COLOR: Record<Wire["kind"], string> = {
  main: "#9db4ff",
  alt: "#fbbf24",
  svc: "#67e8f9",
  key: "#e879f9",
};

export function PipelineDiagram() {
  const [openId, setOpenId] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReducedMotion(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <div className="flow-diagram">
      <div className="fd">
        <div className="fd-scene">
          <div className="fd-glow" aria-hidden="true" />
          <svg
            className="fd-wires"
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="fdg-main" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#e8efff" stopOpacity="0.95" />
                <stop offset="1" stopColor="#8ea2ff" stopOpacity="0.95" />
              </linearGradient>
            </defs>
            {WIRES.map((w) => (
              <g key={w.id}>
                <path
                  className="fd-wire fd-wire-glow"
                  style={{ stroke: WIRE_COLOR[w.kind] }}
                  d={w.d}
                />
                <path
                  className={`fd-wire fd-wire-${w.kind}`}
                  d={w.d}
                />
              </g>
            ))}
            {PORTS.map((p, i) => (
              <circle
                key={`port-${i}`}
                className="fd-port"
                cx={p.x}
                cy={p.y}
                r="2.7"
                fill={p.c}
                style={{ color: p.c } as React.CSSProperties}
              />
            ))}
            {!reducedMotion && (
              <g aria-hidden="true">
                <circle
                  r="3.4"
                  fill="#e8efff"
                  opacity="0.95"
                  style={{ filter: "drop-shadow(0 0 6px rgba(190,210,255,0.9))" }}
                >
                  <animateMotion dur="9.5s" repeatCount="indefinite" path={SPINE_PATH} />
                </circle>
                <circle
                  r="2.4"
                  fill="#fcd34d"
                  opacity="0.9"
                  style={{ filter: "drop-shadow(0 0 5px rgba(252,211,77,0.8))" }}
                >
                  <animateMotion
                    dur="5.5s"
                    begin="2.2s"
                    repeatCount="indefinite"
                    path={FALLBACK_PATH}
                  />
                </circle>
              </g>
            )}
          </svg>
          <div className="fd-floor" aria-hidden="true" />
          <div className="fd-emblem" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/brevox-icon.svg" alt="" width={24} height={24} />
          </div>
          {NODES.map((n, i) => (
            <button
              key={n.id}
              type="button"
              className={`fd-node${n.sup ? " fd-node--sup" : ""}${
                n.tipdown ? " fd-node--tipdown" : ""
              }${n.goal ? " fd-node--goal" : ""}${
                n.id === "paste" ? " fd-node--end" : ""
              }${openId === n.id ? " is-open" : ""}`}
              style={
                {
                  "--lx": pct(n.x, VB_W),
                  "--ty": pct(n.y, VB_H),
                  "--wp": pct(n.w, VB_W),
                  "--z": `${n.z}px`,
                  "--acc": n.accent,
                  "--d": `${(i % 5) * -1.4}s`,
                  "--pd": `${i * 0.45}s`,
                } as React.CSSProperties
              }
              aria-label={`${n.name} — ${n.sub}`}
              onClick={() => setOpenId(openId === n.id ? null : n.id)}
            >
              <span className="fd-ico-tile">
                <n.icon className="fd-ico" size={30} strokeWidth={1.6} aria-hidden />
              </span>
              <span className="fd-name">{n.name}</span>
              <span className="fd-sub">{n.sub}</span>
              <span className="fd-tip" role="tooltip">
                <span className="fd-tip-k">{n.tip.title}</span>
                <span className="fd-tip-b">{n.tip.body}</span>
                <span className="fd-tip-chips">
                  {n.tip.chips.map((c) => (
                    <i key={c}>{c}</i>
                  ))}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
