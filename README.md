<img src=".github/cover.png" alt="Formlite — The form backend you actually own." width="100%">

# Formlite

A self-hosted Formspree alternative - multi-tenant form backend with email notifications and webhooks.

## Features

- 🔒 User authentication (initial setup, login, logout)
- 🔑 Optional single sign-on with any OpenID Connect provider
- 📝 Create and manage multiple forms, grouped in workspaces
- 👥 Invite people to a workspace as admin, member or viewer
- 📧 Email notifications via Mailgun, with a customizable message
- ↩️ Auto-reply to whoever fills in the form (e.g. a lead magnet download link)
- 🔗 Webhook integrations with HMAC signatures
- 🍯 Honeypot spam protection, allowed domains and rate limiting
- 📱 Responsive dashboard

## Environment Variables

### Required (for email notifications)

| Variable | Description | Example |
|----------|-------------|---------|
| `MAILGUN_API_KEY` | Your Mailgun API key | `key-xxxxxxxxxxxxxxxx` |
| `MAILGUN_DOMAIN` | Your Mailgun sending domain | `mg.yourdomain.com` |
| `MAILGUN_FROM_EMAIL` | The "from" email address | `noreply@yourdomain.com` |

> **Note:** In development mode (`NODE_ENV !== 'production'`), email notifications are logged to the console if Mailgun is not configured.

### Optional

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_PATH` | Path to SQLite database file | `/data/freeform.db` |
| `PORT` | Server port | `3000` |
| `ORIGIN` | Canonical public URL (used by SvelteKit). Always trusted for login. | `http://localhost:3000` |
| `TRUSTED_ORIGINS` | Additional origins allowed to log in (comma-separated). Supports wildcards like `https://*.example.com`. | _(none)_ |
| `NODE_ENV` | Environment mode | `development` |
| `MAILGUN_REGION` | Mailgun API region (`us` or `eu`) | `us` |
| `SUBMISSION_RATE_LIMIT_PER_IP` | Max submissions per minute to a form from a single IP. `0` disables. | `10` |
| `SUBMISSION_RATE_LIMIT_PER_FORM` | Max submissions per minute to a form overall. `0` disables. | `120` |
| `AUTOREPLY_LIMIT_PER_RECIPIENT` | Max auto-replies a single address can receive from a form in 24 hours. `0` disables. | `3` |
| `ADDRESS_HEADER` | Header holding the client IP when running behind a reverse proxy (e.g. `X-Forwarded-For`). See below. | _(none)_ |
| `XFF_DEPTH` | Number of trusted proxies in front of the app, when `ADDRESS_HEADER=X-Forwarded-For`. | `1` |
| `OIDC_ISSUER` | OpenID Connect issuer URL. Enables single sign-on together with `OIDC_CLIENT_ID`. See below. | _(none)_ |
| `OIDC_CLIENT_ID` | Client ID registered with your identity provider. | _(none)_ |
| `OIDC_CLIENT_SECRET` | Client secret. Leave empty for public clients (PKCE only). | _(none)_ |
| `OIDC_PROVIDER_NAME` | Name on the login button ("Continue with …"). | `SSO` |
| `OIDC_TOKEN_AUTH_METHOD` | How the client secret is sent: `client_secret_basic` or `client_secret_post`. Must match the client registration. | `client_secret_basic` |
| `OIDC_ACCOUNT_URL` | Account page at your provider. Users with a linked SSO account get a "Manage … account" link in the user menu. | _(none)_ |
| `PASSWORD_LOGIN` | Set to `false` to allow only single sign-on. Ignored when SSO is not configured. | `true` |

### Notification email and auto-reply

In a form's **Settings → Emails** you can change the notification email, and turn on an **auto-reply** sent to whoever fills in the form (for example, the download link of a lead magnet). The auto-reply goes to the address in the `reply_to` or `email` field. Each email shows a live preview; click it to open the editor.

Emails can be written as plain text or HTML, with placeholders:

- `{{name}}`, `{{email}}`, … any field of the form. Nested fields use dots: `address[city]` becomes `{{address.city}}`. Missing fields stay blank.
- `{{form_name}}`, `{{submitted_at}}` and `{{all_fields}}` (every field, one per line).

Values typed by visitors are always escaped, so they can't add markup to an HTML email. HTML emails also get a plain-text version for clients that don't show HTML. In plain-text emails, links you write become clickable.

To limit abuse (someone entering another person's address), values typed by visitors are cut to one short line in auto-replies and are never turned into links, and each address receives at most `AUTOREPLY_LIMIT_PER_RECIPIENT` auto-replies per form per day. The counter is kept in memory, like the other rate limits. Auto-replies are sent from `MAILGUN_FROM_EMAIL`; you can set the sender name and the Reply-To address per form.

Each submission shows what happened to its auto-reply: sent, failed, skipped because of the daily limit, or not sent because there was no email address.

When you turn the auto-reply on for a form that already has submissions, Settings → Emails offers to **send it to past submissions** from the last 24 hours, 7 days or 30 days. Each address gets it once, from its latest submission; addresses that already received it are skipped. Up to 500 emails per run, sent one at a time.

### Workspace members and invites

Each workspace has an owner (whoever created it) and can be shared. On a workspace's **Members** page, the owner and admins invite people by email and pick a role:

| Role | Can |
| --- | --- |
| Owner | Everything. Can't be removed. |
| Admin | Everything except removing the owner: manage forms, invite people, change roles, remove members. |
| Member | Create and delete forms, change their settings, read and delete submissions. |
| Viewer | Read submissions, spam and stats. Changes nothing and doesn't see webhook secrets. |

The invite email contains a link that works once, for 7 days. The link is also shown on the Members page, to share it by hand when email isn't configured. Sending an invite again makes a new link and cancels the previous one.

Opening the link:

- with no Formlite account, the person creates one with the invited email: a password, or "Join with …" when single sign-on is set up;
- with an account, they log in and accept;
- logged in as someone else, they're asked to log out first. The email must match, so a forwarded link can't be used by another account.

Invites are the only way to add people to a Formlite server after setup. Forms created by a member stay in the workspace if that member leaves or is removed.

### Rate limiting behind a reverse proxy

Submissions and login attempts are rate limited per client IP. Behind a reverse proxy (Traefik, Nginx, Dokploy, …) the app only sees the proxy's address unless you set `ADDRESS_HEADER=X-Forwarded-For`; without it, all visitors share the same per-IP limit. Counters are kept in memory, so they are per instance and reset on restart.

Behind Cloudflare, set `ADDRESS_HEADER=CF-Connecting-IP`, and only accept traffic from [Cloudflare's IPs](https://www.cloudflare.com/ips/) on the server (otherwise anyone can send that header). When `ADDRESS_HEADER` is set, the IP shown with each submission and in the Spam tab comes from the same header as the rate limit. Without `ADDRESS_HEADER`, login attempts are counted per connection address; a single-entry `X-Forwarded-For` (what a plain reverse proxy sends) is used instead only when the connection comes from a loopback or private network address, i.e. from a proxy on the same host or Docker network. A client reaching the app directly from the internet can't choose its IP with that header.

**In production, set `ADDRESS_HEADER`** (`X-Forwarded-For` behind Traefik, Nginx or Dokploy, `CF-Connecting-IP` behind Cloudflare) and make sure the app is reachable only through the proxy.

### Multi-domain login

If you serve Formlite from more than one hostname (e.g. while migrating from an old domain), set `TRUSTED_ORIGINS` to the full comma-separated list of accepted origins:

```bash
TRUSTED_ORIGINS=https://old-domain.com,https://new-domain.com
```

Each domain has its own session cookie, so users log in independently on each. Wildcards are supported (`https://*.example.com`) for subdomain setups.

### Single sign-on (OpenID Connect)

Formlite can log users in through any OpenID Connect provider (Authentik, Keycloak, Pocket ID, Zitadel, …). Password login keeps working alongside it.

1. Register Formlite as a client in your provider with this redirect URI:
   `<ORIGIN>/api/auth/oauth2/callback/oidc` (for example `https://forms.example.com/api/auth/oauth2/callback/oidc`).
   Formlite uses the authorization code flow with PKCE and asks for the `openid email profile` scopes.
   Also register the post-logout redirect URI `<ORIGIN>/auth/login`.
2. Set `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` (if your client has one) and optionally `OIDC_PROVIDER_NAME` and `OIDC_ACCOUNT_URL`.
3. Restart. The login page shows a "Continue with …" button.

SSO never creates accounts on its own. A user can log in with SSO only if a Formlite account with the same email already exists (created at setup or from a [workspace invite](#workspace-members-and-invites)), and the provider must report that email as verified (`email_verified`). The first SSO login links the provider identity to that account.

To allow only single sign-on, set `PASSWORD_LOGIN=false`: the password form disappears and the password login endpoint is turned off. Log in once with SSO before turning it on, to check that your account links. If the provider is down, remove the variable and restart to log in with your password again.

Logging out of a session opened with SSO also ends the session at the provider (RP-initiated logout with `id_token_hint`), then returns to the Formlite login page. Sessions opened with a password log out of Formlite only.

## Development

1. Install dependencies:

```bash
npm install
```

2. Initialize the database:

```bash
npm run db:init
```

3. Start the development server:

```bash
npm run dev
```

4. On first visit with a fresh database, you'll be redirected to `/setup` to create the initial admin account. After setup, use `/auth/login` for access.

## Building

Create a production build:

```bash
npm run build
```

The build outputs to `build/` with `build/index.js` as the entry point.

## Running in Production

```bash
NODE_ENV=production \
ORIGIN=https://yourdomain.com \
MAILGUN_API_KEY=your-api-key \
MAILGUN_DOMAIN=mg.yourdomain.com \
MAILGUN_FROM_EMAIL=noreply@yourdomain.com \
DATABASE_PATH=/data/freeform.db \
node build/index.js
```

## Docker Deployment

### Building the Image

```bash
docker build -t freeform .
```

### Running with Docker

```bash
docker run -d \
  --name freeform \
  -p 3000:3000 \
  -v /path/to/data:/data \
  -e NODE_ENV=production \
  -e ORIGIN=https://yourdomain.com \
  -e MAILGUN_API_KEY=your-api-key \
  -e MAILGUN_DOMAIN=mg.yourdomain.com \
  -e MAILGUN_FROM_EMAIL=noreply@yourdomain.com \
  freeform
```

### Using Docker Compose

The easiest way to run Formlite is with Docker Compose:

```bash
# Edit docker-compose.yml to set your environment variables
# Then start the service:
docker-compose up -d

# View logs
docker-compose logs -f

# Stop the service
docker-compose down
```

Example `docker-compose.yml` configuration:

```yaml
services:
  freeform:
    build: .
    ports:
      - "3000:3000"
    volumes:
      - freeform-data:/data
    environment:
      - NODE_ENV=production
      - ORIGIN=https://yourdomain.com
      - MAILGUN_API_KEY=your-api-key
      - MAILGUN_DOMAIN=mg.yourdomain.com
      - MAILGUN_FROM_EMAIL=noreply@yourdomain.com
    healthcheck:
      test: ["CMD", "wget", "-q", "--spider", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3

volumes:
  freeform-data:
```

## Data Persistence

Formlite uses SQLite for data storage. The database file is stored at the path specified by `DATABASE_PATH` (default: `/data/freeform.db`).

### Volume Mount

To persist data across container restarts, mount a volume to the `/data` directory:

```bash
# Docker run
docker run -v /path/to/data:/data freeform

# Or with explicit database path
docker run -v /path/to/data:/data -e DATABASE_PATH=/data/freeform.db freeform
```

The database directory is automatically created if it doesn't exist.

## Releases and Changelog

Every notable change is recorded in [`CHANGELOG.md`](CHANGELOG.md) ([Keep a Changelog](https://keepachangelog.com) format, [Semantic Versioning](https://semver.org)). The same file is rendered on the marketing site at `/changelog`.

The changelog is for people who self host the app: list only changes to the app image. Changes that only touch the marketing site (`src/routes-marketing/`, `src/lib/landing/`, the `marketing` Docker stage) don't get an entry and don't need a release.

While working, add entries under `## [Unreleased]`. To cut a release:

1. Rename `## [Unreleased]` to `## [X.Y.Z] - YYYY-MM-DD` and add a fresh empty `## [Unreleased]` above it. Update the compare links at the bottom.
2. Set `"version"` in `package.json` (and `npm install` to sync the lockfile). `npm run test:changelog` checks the two match.
3. After merging to `main`, tag and publish:

   ```bash
   git tag -a vX.Y.Z -m "vX.Y.Z" && git push origin vX.Y.Z
   gh release create vX.Y.Z --title "vX.Y.Z" --notes "<the release's section from CHANGELOG.md>"
   ```

Bump the **major** version when upgrading needs manual action, **minor** for new features, **patch** for fixes and security updates.

## Marketing Site

The marketing site (`src/routes-marketing/`) is a separate, fully prerendered static build. It has no database, no env vars, and shares the same repository as the app via the `DEPLOY_TARGET` switch in `svelte.config.js`.

### Local build

```bash
npm run build:marketing   # outputs static files to build/
npm run preview:marketing # preview locally
```

### Docker

The `Dockerfile` is multi-stage with two final targets:

| Target | Runtime | Port | What it serves |
|--------|---------|------|----------------|
| `app` (default) | node + SQLite | 3000 | The full app |
| `marketing` | nginx | 80 | Prerendered marketing site |

Build the marketing image directly:

```bash
docker build --target marketing -t formlite-marketing .
docker run -p 80:80 formlite-marketing
```

Or use the dedicated compose file:

```bash
PUBLIC_APP_URL=https://app.your-domain.com docker compose -f docker-compose.marketing.yml up -d
```

### Marketing CTAs → App

The marketing page's CTAs ("Log in", "Get started", …) need to point at the running app. Set the **build-time** env var `PUBLIC_APP_URL` to the app's public URL (e.g. `https://app.your-domain.com`). If unset, the CTAs render as relative paths (only useful when marketing and app share a host).

In Dokploy this is just a build arg / environment variable on the marketing application.

### Deploying to Dokploy (or any compose-based PaaS)

Create a **second application** in Dokploy pointed at the same git repo, and set:

| Dokploy field | Value |
|---------------|-------|
| Application type | **Docker Compose** |
| Compose file path | `docker-compose.marketing.yml` |
| Environment variables | `PUBLIC_APP_URL=https://app.your-domain.com` |
| Domain | e.g. `www.your-domain.com` |

That's the only switch needed. The first application keeps using the default `docker-compose.yml` for the app.

If you prefer the **Dockerfile** application type instead of Compose, set:

| Dokploy field | Value |
|---------------|-------|
| Dockerfile path | `./Dockerfile` |
| Build stage / target | `marketing` |
| Build args | `PUBLIC_APP_URL=https://app.your-domain.com` |
| Internal port | `80` |

No runtime env vars are required (the site is static).
