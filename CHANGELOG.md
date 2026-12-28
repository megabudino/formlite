# Changelog

All notable changes to the Formlite app (the Docker image you self host) are documented
in this file. Changes that only touch the marketing site (formlite.org) are not listed.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html):

- **Major**: upgrading needs manual action (renamed env vars, manual migrations, breaking changes).
- **Minor**: new features. Upgrade by pulling the new image.
- **Patch**: fixes and security updates.

## [Unreleased]

### Fixed

- Members page: pressing Cancel when asked to confirm Remove or Leave no longer removes the member.

## [1.1.0] - 2026-11-30

### Added

- Workspace members: invite people by email to a workspace as **admin**, **member** or **viewer**, from its new Members page. Invite links work once, for 7 days, and can also be copied and shared by hand.
- Invited people without an account create one from the invite link, with a password or with single sign-on.
- Shared workspaces show your role on the dashboard. Viewers get a read-only form page: no settings, no deletes.

### Changed

- The login page returns to the page you came from (for example an invite link) after you log in.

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

[Unreleased]: https://github.com/megabudino/formlite/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/megabudino/formlite/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/megabudino/formlite/releases/tag/v1.0.0
