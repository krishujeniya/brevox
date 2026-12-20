import { BREVOX_TAG } from "./generated-meta";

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
  about: "/about",
  changelog: "/changelog",
  faq: "/faq",
  terms: "/terms",
  llms: "/llms.txt",
  agyos: "https://agyos.pages.dev/",
  sponsor: "https://github.com/sponsors/krishujeniya",
  author: "https://krishujeniya.pages.dev/",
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

export type InstallTab = {
  id: "unix" | "windows";
  label: string;
  command: string;
};

export const INSTALL_TABS: readonly InstallTab[] = [
  {
    id: "unix",
    label: "Linux & macOS",
    command:
      "curl -fsSL https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.sh | sh",
  },
  {
    id: "windows",
    label: "Windows",
    command:
      "irm https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.ps1 | iex",
  },
];

export function artifactDownloadUrl(file: string): string {
  return `${REPO_URL}/releases/download/${BREVOX_TAG}/${file}`;
}
