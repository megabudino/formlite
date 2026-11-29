# Changelog

All notable changes to Formlite are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html):

- **Major**: upgrading needs manual action (renamed env vars, manual migrations, breaking changes).
- **Minor**: new features. Upgrade by pulling the new image.
- **Patch**: fixes and security updates.

## [Unreleased]

## [1.0.1] - 2026-11-20

### Security

- Marketing site: bump nginx to 1.31.9 with the November 2026 security fixes. The app image is unchanged.

## [1.0.0] - 2026-11-18

First public release, launched on Product Hunt.

### Added

- Form endpoints: point any HTML form at Formlite, no JavaScript SDK required.
- Email notifications via Mailgun, with a customizable message per form.
- Auto-reply to whoever fills in the form, in plain text or HTML.
- HMAC-signed webhooks.
- Workspaces to keep forms for each client or project separate.
- Inbox per form: read submissions, reply by email, delete in bulk.
- Stats dashboard with traffic, submissions per form and a heatmap of peak hours.
- Integration guide for each form, with a ready-to-use AI prompt.
- Spam protection: honeypot, allowed domains and per-IP rate limiting.
- Optional single sign-on with any OpenID Connect provider.
- Real client IP for submissions behind Cloudflare and other reverse proxies.
- Single Docker image with SQLite and automatic database migrations.

[Unreleased]: https://github.com/megabudino/formlite/compare/v1.0.1...HEAD
[1.0.1]: https://github.com/megabudino/formlite/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/megabudino/formlite/releases/tag/v1.0.0
