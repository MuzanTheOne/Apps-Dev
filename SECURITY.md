# Security Policy

## Privacy & Data Architecture

Steady is designed as a zero-telemetry, offline-first application:

- **Your data never leaves your device.** There are no user accounts, no backend servers, no analytics, and no external network requests.
- **On-device encryption:** When a PIN or passphrase is configured, Steady derives an encryption key using PBKDF2-SHA256 (310,000 iterations with a random 16-byte salt) and encrypts all stored logs, journal entries, reasons, and settings using AES-256-GCM via the browser's Web Crypto API.
- **No stored secrets:** Neither the PIN/passphrase nor the derived encryption key is persisted to disk.
- **Encrypted backups:** Exported backups are encrypted with AES-256-GCM using a user-supplied passphrase before download.
- **Automatic locking & content privacy:** The app locks automatically after the configured idle period and obscures sensitive screen content when moved to the background or app switcher.

## Supported Versions

Only the latest release on the main branch is actively maintained with security updates.

## Reporting a Vulnerability

If you discover a security or privacy vulnerability in Steady:

1. **Do not** open a public issue with exploit details.
2. Send a detailed report to the maintainers via private security disclosure (include steps to reproduce, affected components, and potential impact).
3. You can expect an acknowledgment within 72 hours and a coordinated fix timeline once verified.

## Security Controls

- Strict `Content-Security-Policy` (`default-src 'self'`, `connect-src 'self'`, `object-src 'none'`).
- `Referrer-Policy: no-referrer` and `X-Content-Type-Options: nosniff`.
- All user-entered text is sanitized and rendered safely through React text bindings with zero `dangerouslySetInnerHTML` usage.
