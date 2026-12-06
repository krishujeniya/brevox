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
