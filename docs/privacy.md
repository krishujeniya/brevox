# Privacy & Security

## The short version

Brevox sends **only the audio you dictate** to Google Gemini, **only while
you're dictating**, and **nothing else leaves your machine**. No telemetry,
no analytics, no crash upload, no accounts.

## Data flows

| Data | Where it goes | Stored? |
|---|---|---|
| Microphone audio | Gemini Live WS → batch fallback | RAM ring buffer only, freed on stop. **Never disk.** |
| Transcript text | Gemini Stage 2 (same API) | Local history (last 20) — disable in Settings |
| Final prompt | Your focused app via simulated paste | Clipboard (restored after paste if enabled) |
| API key | OS keychain only | Keyring — never in config files or logs |

## Network allowlist

The app talks **exclusively** to `generativelanguage.googleapis.com`
(WebSocket + REST). There is no other outbound endpoint in the codebase.

## Secret scrubbing

Before text reaches Stage 2 or your clipboard, a local scrubber masks
credential-shaped strings:

- Known token prefixes (`AIza…`, `sk-…`, `ghp_…`, `AKIA…`, `xox…`, `ya29.…`)
- `KEY=value` / `label: value` pairs with sensitive names (password, token,
  secret, api_key, …)
- PEM blocks (`-----BEGIN … PRIVATE KEY-----`)

Dictating "my key is AIza…" won't leak the key into prompts or history.

## What we deliberately don't do

- ❌ No telemetry or usage analytics
- ❌ No crash reporting / Sentry
- ❌ No accounts, no cloud sync
- ❌ No audio or transcript logging to disk
- ❌ No third-party SDKs with their own endpoints

## Reporting a security issue

Please **do not** open a public issue for vulnerabilities. Use
[GitHub private vulnerability reporting](https://github.com/krishujeniya/brevox/security/advisories/new)
or email via the maintainer's GitHub profile.
