# Changelog

All notable changes to the Formlite app (the Docker image you self host) are documented
in this file. Changes that only touch the marketing site (formlite.org) are not listed.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html):

- **Major**: upgrading needs manual action (renamed env vars, manual migrations, breaking changes).
- **Minor**: new features. Upgrade by pulling the new image.
- **Patch**: fixes and security updates.

## [Unreleased]

### Security

- Updated better-auth from 1.4.15 to 1.7.32. Fixes GHSA-g38m-r43w-p2q7 (account takeover through OAuth linking to a pre-registered account whose email was never verified) and the other high-severity advisories affecting versions before 1.6.11. Single sign-on links only accounts whose email is verified on both sides.
- Updated SvelteKit from 2.50.0 to 2.70.4 (request body size limit bypass, ReDoS in the `Accept` header parser), plus Svelte, Vite and adapter patch releases.
- The Docker image now runs on Node.js 22 instead of Node.js 20, which is end of life.
- Login rate limiting counts attempts per visitor again with better-auth 1.7: Formlite passes it the client IP SvelteKit resolves (`ADDRESS_HEADER` / `XFF_DEPTH`, else a single `X-Forwarded-For`, else the connection address). Without this, requests with no recognised IP shared one limit, so anyone could block login for everyone.
- Without `ADDRESS_HEADER`, `X-Forwarded-For` is trusted only on connections from a loopback or private network address (a reverse proxy on the same host or Docker network), so a client reaching the app directly can't choose the IP its login attempts are counted under. Setting `ADDRESS_HEADER` is recommended in production.

### Changed

- Node.js 22 or newer is required to run Formlite outside Docker.
- Login cookies are marked `Secure` (`__Secure-` prefix) when `ORIGIN` is an `https://` URL. Everyone has to log in again once after upgrading.
- Single sign-on keeps the same redirect URI (`<ORIGIN>/api/auth/oauth2/callback/oidc`): no change is needed at your identity provider.
- On phones and touch screens, form tabs, switches, the theme toggle and the workspace menu button are at least 44×44 px, so they're easier to tap.

### Fixed

- After logging in, a `?redirect=` target containing tabs, newlines or backslashes goes to the home page. Before, a target such as `/<tab>/example.com` left you on the login page with no message. The same applies to targets with dot segments, such as `/..//example.com`.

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
