import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, "..", "out");

function walkFiles(dir, ext) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...walkFiles(full, ext));
    } else if (entry.endsWith(ext)) {
      results.push(full);
    }
  }
  return results;
}

const htmlFiles = walkFiles(outDir, ".html").sort();

const NON_EXEC_TYPES = new Set([
  "application/ld+json",
  "application/json",
  "importmap",
  "speculationrules",
]);

function isWordBoundaryChar(ch) {
  return ch === "" || /[\s/>]/.test(ch);
}

function getAttrValue(attrs, name) {
  const lower = attrs.toLowerCase();
  const target = name.toLowerCase();
  let pos = 0;
  while (pos < lower.length) {
    const idx = lower.indexOf(target, pos);
    if (idx === -1) return null;
    const before = idx === 0 ? "" : lower[idx - 1];
    const afterIdx = idx + target.length;
    const after = afterIdx < lower.length ? lower[afterIdx] : "";
    if (!isWordBoundaryChar(before) && before !== "=") {
      pos = afterIdx;
      continue;
    }
    if (after !== "" && !/[\s=]/.test(after)) {
      pos = afterIdx;
      continue;
    }
    let eq = afterIdx;
    while (eq < lower.length && /\s/.test(lower[eq])) eq++;
    if (lower[eq] !== "=") return "";
    eq++;
    while (eq < lower.length && /\s/.test(lower[eq])) eq++;
    const quote = attrs[eq];
    if (quote === '"' || quote === "'") {
      const endQuote = attrs.indexOf(quote, eq + 1);
      return endQuote === -1 ? "" : attrs.slice(eq + 1, endQuote);
    }
    let end = eq;
    while (end < attrs.length && !/[\s>]/.test(attrs[end])) end++;
    return attrs.slice(eq, end);
  }
  return null;
}

/**
 * Linear-time scanner for inline executable <script> blocks.
 * Avoids regex tag matching (handles arbitrary whitespace before `>`).
 */
function extractInlineScripts(html) {
  const lower = html.toLowerCase();
  const scripts = [];
  let cursor = 0;

  while (cursor < html.length) {
    const open = lower.indexOf("<script", cursor);
    if (open === -1) break;
    const nextChar = lower[open + 7] ?? "";
    if (!isWordBoundaryChar(nextChar)) {
      cursor = open + 7;
      continue;
    }

    const openEnd = html.indexOf(">", open + 7);
    if (openEnd === -1) break;
    const attrs = html.slice(open + 7, openEnd);

    // Find matching </script ...> end tag allowing whitespace before `>`
    let search = openEnd + 1;
    let closeStart = -1;
    let closeEnd = -1;
    while (search < html.length) {
      const candidate = lower.indexOf("</script", search);
      if (candidate === -1) break;
      const tailChar = lower[candidate + 8] ?? "";
      if (!isWordBoundaryChar(tailChar)) {
        search = candidate + 8;
        continue;
      }
      const endGt = html.indexOf(">", candidate + 8);
      if (endGt === -1) break;
      closeStart = candidate;
      closeEnd = endGt + 1;
      break;
    }

    if (closeStart === -1) break;
    cursor = closeEnd;

    if (getAttrValue(attrs, "src") !== null) continue;
    const rawType = (getAttrValue(attrs, "type") ?? "").trim().toLowerCase();
    if (NON_EXEC_TYPES.has(rawType)) continue;

    const body = html.slice(openEnd + 1, closeStart);
    if (body.length > 0) scripts.push(body);
  }

  return scripts;
}

function buildCsp(scriptHashes) {
  const scriptSrc = ["'self'", ...Array.from(scriptHashes).sort()].join(" ");
  const csp = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    "object-src 'none'",
    "upgrade-insecure-requests",
  ].join("; ");

  const MAX_HEADER_VALUE_LEN = 1900;
  if (csp.length > MAX_HEADER_VALUE_LEN) {
    throw new Error(
      `Generated CSP exceeds Cloudflare Pages safe limit (${csp.length} > ${MAX_HEADER_VALUE_LEN}) with ${scriptHashes.size} script hashes.`,
    );
  }
  return csp;
}

if (htmlFiles.length === 0) {
  throw new Error(`No HTML files found in ${outDir}`);
}

function isNextFlightScript(attrs, body) {
  if (attrs.trim() !== "") return false;
  return (
    body.startsWith("(self.__next_f=") ||
    body.startsWith("self.__next_f.push(")
  );
}

/**
 * Coalesces immediately adjacent Next.js RSC flight payload `<script>` blocks
 * into a single `<script>` block so pages with many content blocks stay well
 * below Cloudflare Pages' 2000-byte CSP header limit while keeping strict
 * SHA-256 script hashing intact.
 */
function coalesceNextFlightScripts(html) {
  const lower = html.toLowerCase();
  const spans = [];
  let cursor = 0;

  while (cursor < html.length) {
    const open = lower.indexOf("<script", cursor);
    if (open === -1) break;
    const nextChar = lower[open + 7] ?? "";
    if (!isWordBoundaryChar(nextChar)) {
      cursor = open + 7;
      continue;
    }

    const openEnd = html.indexOf(">", open + 7);
    if (openEnd === -1) break;
    const attrs = html.slice(open + 7, openEnd);

    let search = openEnd + 1;
    let closeStart = -1;
    let closeEnd = -1;
    while (search < html.length) {
      const candidate = lower.indexOf("</script", search);
      if (candidate === -1) break;
      const tailChar = lower[candidate + 8] ?? "";
      if (!isWordBoundaryChar(tailChar)) {
        search = candidate + 8;
        continue;
      }
      const endGt = html.indexOf(">", candidate + 8);
      if (endGt === -1) break;
      closeStart = candidate;
      closeEnd = endGt + 1;
      break;
    }

    if (closeStart === -1) break;
    cursor = closeEnd;

    const body = html.slice(openEnd + 1, closeStart);
    if (isNextFlightScript(attrs, body)) {
      spans.push({ start: open, end: closeEnd, body });
    }
  }

  if (spans.length <= 1) return html;

  const groups = [];
  let current = [spans[0]];
  for (let i = 1; i < spans.length; i++) {
    const prev = spans[i - 1];
    const curr = spans[i];
    if (html.slice(prev.end, curr.start).trim() === "") {
      current.push(curr);
    } else {
      groups.push(current);
      current = [curr];
    }
  }
  groups.push(current);

  let out = "";
  let pos = 0;
  let changed = false;
  for (const group of groups) {
    if (group.length <= 1) continue;
    changed = true;
    const first = group[0];
    const last = group[group.length - 1];
    out += html.slice(pos, first.start);
    out += `<script>${group.map((s) => s.body).join(";")}</script>`;
    pos = last.end;
  }
  if (!changed) return html;
  out += html.slice(pos);
  return out;
}

const routeHashes = new Map();
for (const file of htmlFiles) {
  const rel = path.relative(outDir, file).split(path.sep).join("/");
  const original = readFileSync(file, "utf8");
  const html = coalesceNextFlightScripts(original);
  if (html !== original) {
    writeFileSync(file, html, "utf8");
  }
  const hashes = new Set();
  for (const body of extractInlineScripts(html)) {
    const digest = createHash("sha256").update(body, "utf8").digest("base64");
    hashes.add(`'sha256-${digest}'`);
  }
  routeHashes.set(rel, hashes);
}

// Use index.html's exact script hashes as the default policy for /*
const defaultHashes = routeHashes.get("index.html");
if (!defaultHashes) {
  throw new Error(`Missing index.html in ${outDir}`);
}
const defaultCsp = buildCsp(defaultHashes);

// Build per-route detach/override blocks for any route whose inline script hash set differs
const overrideBlocks = [];
let maxLen = defaultCsp.length;

for (const [rel, hashes] of routeHashes.entries()) {
  if (rel === "index.html") continue;
  // Skip Next.js internal error placeholder directories that aren't public routes
  if (rel.startsWith("_not-found")) continue;

  const routeCsp = buildCsp(hashes);
  if (routeCsp === defaultCsp) continue;
  if (routeCsp.length > maxLen) maxLen = routeCsp.length;

  const paths = [];
  if (rel.endsWith("/index.html")) {
    const base = `/${rel.slice(0, -"/index.html".length)}`;
    paths.push(base, `${base}/`);
  } else if (rel.endsWith(".html")) {
    const stem = `/${rel.slice(0, -".html".length)}`;
    paths.push(stem, `/${rel}`);
  } else {
    paths.push(`/${rel}`);
  }

  for (const routePath of paths) {
    overrideBlocks.push(
      `${routePath}\n  ! Content-Security-Policy\n  Content-Security-Policy: ${routeCsp}`,
    );
  }
}

const overridesSection =
  overrideBlocks.length > 0 ? `\n${overrideBlocks.join("\n\n")}\n` : "";

// Cache rules for extensionless routes and .txt RSC payloads — /*​.html only
// matches literal ".html" requests, and Pages matches rules on the request path.
const cachePaths = new Set();
for (const rel of routeHashes.keys()) {
  if (rel.startsWith("_not-found")) continue;
  if (rel === "index.html") continue;
  if (rel.endsWith("/index.html")) {
    cachePaths.add(`/${rel.slice(0, -"/index.html".length)}`);
  } else if (rel.endsWith(".html")) {
    cachePaths.add(`/${rel.slice(0, -".html".length)}`);
  } else {
    cachePaths.add(`/${rel}`);
  }
}
for (const file of walkFiles(outDir, ".txt")) {
  const rel = path.relative(outDir, file).split(path.sep).join("/");
  if (rel.startsWith("_not-found")) continue;
  cachePaths.add(`/${rel}`);
}
// These already carry explicit long-cache rules below.
for (const p of ["/llms.txt", "/robots.txt", "/sitemap.xml"]) cachePaths.delete(p);
const cacheBlocks = [...cachePaths]
  .sort()
  .map((p) => `${p}\n  Cache-Control: public, max-age=0, must-revalidate`);
const cacheSection = `\n${cacheBlocks.join("\n\n")}\n`;

const headersFile = `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Cross-Origin-Opener-Policy: same-origin
  Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
  Content-Security-Policy: ${defaultCsp}
${overridesSection}${cacheSection}/*.html
  Cache-Control: public, max-age=0, must-revalidate

/
  Cache-Control: public, max-age=0, must-revalidate

/llms.txt
  Cache-Control: public, max-age=3600, must-revalidate
  Content-Type: text/plain; charset=utf-8

/robots.txt
  Cache-Control: public, max-age=3600, must-revalidate

/sitemap.xml
  Cache-Control: public, max-age=3600, must-revalidate

/manifest.webmanifest
  Cache-Control: public, max-age=3600, must-revalidate

/_next/static/*
  Cache-Control: public, max-age=31536000, immutable

/images/*
  Cache-Control: public, max-age=2592000, immutable

/favicon.png
  Cache-Control: public, max-age=2592000, immutable

/og-image.png
  Cache-Control: public, max-age=86400, must-revalidate
`;

writeFileSync(path.join(outDir, "_headers"), headersFile, "utf8");
console.log(
  `Generated out/_headers (${routeHashes.size} HTML files, ${overrideBlocks.length} per-route CSP overrides, max CSP length ${maxLen}).`,
);
