# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| 0.1.x   | ✅ |

## Reporting a Vulnerability

Please report security vulnerabilities via
[GitHub private vulnerability reporting](https://github.com/krishujeniya/brevox/security/advisories/new).
Do **not** open public issues for security reports.

You'll receive an acknowledgment within 72 hours. Please include:

- A description of the vulnerability and its impact
- Steps to reproduce (PoC appreciated)
- Affected versions/platforms

## Scope notes

- The only permitted network endpoint is `generativelanguage.googleapis.com`.
- Audio is RAM-only; the API key lives in the OS keychain.
- Credential-shaped strings are scrubbed before Stage 2 and paste.

## Official distribution channels

Official Brevox binaries, install scripts, and `SHA256SUMS.txt` are published
only from `https://github.com/krishujeniya/brevox` (GitHub Releases and `main`).
Third-party download sites and unaffiliated packages may redistribute older or
modified builds; always verify downloaded artifacts against the release
`SHA256SUMS.txt` before running them.

## Code signing policy

`v0.1.0` release binaries are currently unsigned while open-source signing
onboarding (e.g., [SignPath Foundation](https://signpath.org/) for Windows CI
builds) is planned for a future release.

- **Committers & Reviewers**: `@krishujeniya`
- **Approvers**: `@krishujeniya`
- All release builds originate directly from public source in this repository
  via `.github/workflows/release.yml` with MFA-protected accounts and least-privilege
  CI permissions (`contents: read` on build runners).
