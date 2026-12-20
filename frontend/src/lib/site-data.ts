import { BREVOX_TAG, BREVOX_VERSION } from "./generated-meta";

export const SITE_URL = "https://brevox.pages.dev";
export const REPO_URL = "https://github.com/krishujeniya/brevox";

export const LINKS = {
  repo: REPO_URL,
  issues: `${REPO_URL}/issues`,
  docs: "/docs",
  releases: `${REPO_URL}/releases`,
  latestRelease: `${REPO_URL}/releases/tag/${BREVOX_TAG}`,
  gettingStarted: "/docs/getting-started",
  usage: "/docs/usage",
  troubleshooting: "/docs/troubleshooting",
  privacy: "/docs/privacy",
  changelog: "/changelog",
  faq: "/faq",
  terms: "/terms",
  skill: `${REPO_URL}/blob/main/brevox/skills/brevox/SKILL.md`,
  llms: "/llms.txt",
  agyos: "https://agyos.pages.dev/",
  sponsor: "https://github.com/sponsors/krishujeniya",
  author: "https://krishujeniya.pages.dev/",
  aiStudio: "https://aistudio.google.com/apikey",
} as const;

export type DocNavItem = {
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  href: string;
};

export const DOC_NAV_ITEMS: readonly DocNavItem[] = [
  {
    slug: "overview",
    title: "Documentation Overview",
    shortTitle: "Overview",
    description: "Quick install commands, CLI reference, and guide index.",
    href: "/docs",
  },
  {
    slug: "getting-started",
    title: "Getting Started",
    shortTitle: "Getting Started",
    description: "Install Brevox, add your Gemini key to the OS keychain, and dictate your first prompt.",
    href: "/docs/getting-started",
  },
  {
    slug: "usage",
    title: "Usage Guide",
    shortTitle: "Usage",
    description: "Pill states, hotkeys, 5 prompt modes, settings, per-app overrides, and CLI flags.",
    href: "/docs/usage",
  },
  {
    slug: "troubleshooting",
    title: "Troubleshooting",
    shortTitle: "Troubleshooting",
    description: "Diagnostics with brevox --diagnose, Wayland paste tools, hotkeys, and model IDs.",
    href: "/docs/troubleshooting",
  },
  {
    slug: "faq",
    title: "FAQ",
    shortTitle: "FAQ",
    description: "Cost, platforms, RAM-only audio, API key storage, Wayland paste, and uninstalling.",
    href: "/faq",
  },
  {
    slug: "privacy",
    title: "Privacy & Security",
    shortTitle: "Privacy",
    description: "RAM-only audio, OS keychain credentials, local secret scrubbing, and single-host network allowlist.",
    href: "/docs/privacy",
  },
  {
    slug: "terms",
    title: "Terms of Service",
    shortTitle: "Terms",
    description: "MIT license, BYOK API costs, acceptable use, and warranty disclaimer.",
    href: "/terms",
  },
  {
    slug: "changelog",
    title: "Changelog",
    shortTitle: "Changelog",
    description: "Release notes for every Brevox version.",
    href: "/changelog",
  },
];

export const VERSION_LABEL = BREVOX_TAG;

export type PipelineStage = {
  step: string;
  name: string;
  label: string;
  output: string;
};

export const PIPELINE_STAGES: readonly PipelineStage[] = [
  {
    step: "01",
    name: "Mic (RAM)",
    label: "Stage 1 · Capturing 16 kHz PCM audio in RAM (Ctrl+Shift+Space)",
    output:
      '"uh hey refactor the auth middleware so jwt expiry checks cleanly and make sure expired refresh tokens return 401 with 30 seconds clock skew"',
  },
  {
    step: "02",
    name: "Gemini Live WS",
    label: "Stage 2 · Real-time SMART transcript (batch fallback ready)",
    output:
      "Transcript verified (0.4s): Refactor auth middleware to verify JWT expiry cleanly. Expired refresh token returns 401. Clock skew tolerance 30s.",
  },
  {
    step: "03",
    name: "Flash Lite",
    label: "Stage 3 · Gemini Flash Lite → Architect Mode + secret scrubber",
    output:
      "Structuring Markdown sections (Objective, Requirements, Edge Cases)... 0 credential-shaped strings detected.",
  },
  {
    step: "04",
    name: "Paste Engine",
    label: "Stage 4 · Pasted into active editor (clipboard restored)",
    output: `## Objective
Refactor auth middleware to verify JWT expiry cleanly.

## Edge Cases
- Expired refresh token returns 401
- Clock skew tolerance: 30s`,
  },
];

export type PromptMode = {
  id: string;
  num: string;
  title: string;
  description: string;
  output: string;
};

export const PROMPT_MODES: readonly PromptMode[] = [
  {
    id: "architect",
    num: "/ 01",
    title: "Architect",
    description: "Objective · Requirements · Edge Cases",
    output: `## Objective
Add SQLite WAL mode and connection pooling to the sync worker.

## Constraints
- Zero breaking schema migrations
- Preserve offline queue order`,
  },
  {
    id: "cli",
    num: "/ 02",
    title: "CLI Agent",
    description: "Dense imperative single block",
    output:
      "Enable SQLite WAL mode in brevox/src-tauri/src/db.rs, configure a bounded connection pool (max 4), verify offline queue ordering with cargo test, and avoid schema changes.",
  },
  {
    id: "bug",
    num: "/ 03",
    title: "Bug Report",
    description: "Symptoms · Expected vs Actual · Repro",
    output: `## Symptoms
Wayland paste drops the first 2 characters on Sway.

## Expected vs Actual
Full Markdown block pastes cleanly; currently clipped.

## Repro Notes
Trigger Ctrl+Shift+Space inside Alacritty on Wayland.`,
  },
  {
    id: "clean",
    num: "/ 04",
    title: "Clean Dictation",
    description: "Verbatim transcript, no restructuring",
    output:
      "Enable SQLite WAL mode and connection pooling in the sync worker without any breaking schema migrations, and make sure we preserve the offline queue order.",
  },
  {
    id: "custom",
    num: "/ 05",
    title: "Custom",
    description: "Your own name & formatting rules",
    output: `[Custom: PR Summary]
- Scope: Sync worker SQLite WAL + pooling
- Risk: Low (backward-compatible pragma)
- Verification: cargo test --workspace`,
  },
];

export type InstallTabId = "unix" | "windows" | "agent" | "diagnose";

export type InstallTab = {
  id: InstallTabId;
  label: string;
  command: string;
  note: string;
  links: readonly { label: string; href: string }[];
};

export const INSTALL_TABS: readonly InstallTab[] = [
  {
    id: "unix",
    label: "Linux & macOS",
    command:
      "curl -fsSL https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.sh | sh",
    note: "Verifies SHA-256 against SHA256SUMS.txt. Supports .deb, .rpm, .AppImage (amd64/arm64), and macOS 12+ .dmg (Apple Silicon & Intel). Pass sh -s -- --dry-run to preview or --method appimage for no-sudo Linux installs. Wayland users need wtype or ydotool.",
    links: [
      { label: `${BREVOX_TAG} Release Downloads`, href: LINKS.latestRelease },
      { label: "Getting Started Guide", href: LINKS.gettingStarted },
      { label: "Get a Gemini API key", href: LINKS.aiStudio },
    ],
  },
  {
    id: "windows",
    label: "Windows",
    command:
      "irm https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.ps1 | iex",
    note: `Installs Brevox on Windows 10+ (x64) with SHA-256 verification against SHA256SUMS.txt. Direct installers also ship as Brevox_${BREVOX_VERSION}_x64-setup.exe and Brevox_${BREVOX_VERSION}_x64_en-US.msi. Set $env:BREVOX_SILENT = "1" for silent install.`,
    links: [{ label: "Windows Release Artifacts", href: LINKS.latestRelease }],
  },
  {
    id: "agent",
    label: "Coding Agent",
    command: "npx skills add krishujeniya/brevox",
    note: "Add the Brevox skill to your coding agent, or point it directly to brevox/skills/brevox/SKILL.md to install the verified release and run environment diagnostics automatically.",
    links: [{ label: "Inspect SKILL.md", href: LINKS.skill }],
  },
  {
    id: "diagnose",
    label: "Diagnostics",
    command: "brevox --diagnose",
    note: "Prints a JSON environment report covering microphone access, paste engines, and Wayland/X11 portals with single-line fix hints. First launch opens a 20-second guided wizard to store your Gemini API key in the OS keychain.",
    links: [{ label: "Troubleshooting Docs", href: LINKS.troubleshooting }],
  },
];

export function artifactDownloadUrl(file: string): string {
  return `${REPO_URL}/releases/download/${BREVOX_TAG}/${file}`;
}
