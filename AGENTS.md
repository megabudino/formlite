<!-- zeromega:skills:start -->
<!-- Gestito dal comando zeromega-skills: viene riscritto a ogni installazione, non modificarlo a mano. -->

## Zeromega skills

At the start of every session, run `zeromega-skills --check` once. If it reports
that something is out of date, tell the user (quote its message) before starting
the task, and don't update anything yourself: installing rewrites committed files.
If the command is not found, skip this step.

Before the tasks below, read the linked guide. Project-specific notes (where
tokens, layouts, the sitemap and redirects live) are in the rest of this file.

| Skill | Read it when |
| --- | --- |
| [`zeromega-design-system`](./.claude/skills/zeromega-design-system/SKILL.md) | Keep a front-end codebase's UI orderly without over-abstracting — design tokens instead of hand-written values, UI that stays next to the only page using it, and extraction into a shared component on the second use. Use before creating or editing a page or a shared component, or before adding colours, spacing or fonts, in any web project (examples are SvelteKit + Tailwind; the rules apply to any framework). |
| [`zeromega-i18n`](./.claude/skills/zeromega-i18n/SKILL.md) | Rules for multilingual sites — locale in the URL, translated slugs, one declared link between a page and its translation from which hreflang, the language switcher and the sitemap are derived, partial translations without dead ends, UI strings without one language leaking into another, html lang / og:locale / inLanguage, Intl formatting, and keeping translations in sync. Use when adding a language, translating a page or article, creating or editing a page or content file in a site that has more than one language, touching the language switcher, hreflang, the sitemap or a shared component that shows text. |
| [`zeromega-page-types`](./.claude/skills/zeromega-page-types/SKILL.md) | Decide whether a page is a marketing page or prose content and build it accordingly, in a file-first site where the file tree is the source of truth — routes, page metadata, index pages and the sitemap all come from files, never from hand-kept lists or a database. Use when adding a page, an article, a case study or a new content type, when building an index/listing page, or when a page mixes persuasion and long-form text. |
| [`zeromega-redirects`](./.claude/skills/zeromega-redirects/SKILL.md) | Manage URL redirects from one central file — adding a rule when a page moves, is renamed or is deleted, avoiding redirect chains, moving whole folders with prefix rules, keeping query strings, updating internal links, and verifying the result. Use whenever a published URL changes or disappears, when renaming or moving a route folder, or when editing the redirects file or the code that applies it. |
| [`zeromega-seo`](./.claude/skills/zeromega-seo/SKILL.md) | Technical SEO every page must have when it's created or changed, in a file-first site — title and description, canonical, robots/noindex, Open Graph, structured data (JSON-LD) by page type, headings, images, sitemap inclusion and redirects. Use when adding or editing any page, article, layout or head/meta component, when changing a URL, or when touching robots.txt or the sitemap. Not an audit and not copywriting. |
| [`zeromega-tracking`](./.claude/skills/zeromega-tracking/SKILL.md) | Google Ads conversion tracking (and GA4, when the site has it) without Google Tag Manager — walkerOS with the gtag destination, Google Consent Mode v2 (advanced) driven by a cookie banner, and enhanced conversions from form data. Covers the banner (orestbida/cookieconsent by default; iubenda, Cookiebot, CookieYes, Usercentrics, OneTrust/CookiePro, CookieFirst), the privacy/cookie page, tests and verification in production. Use when replacing GTM, adding or changing a conversion, a cookie banner/CMP or consent handling, or when conversions or consent don't show up in Google Ads or Tag Assistant. |
<!-- zeromega:skills:end -->

## Formlite project notes

The repo builds two things from one SvelteKit codebase, chosen by `DEPLOY_TARGET` in `svelte.config.js`: the **app** (`src/routes-app/`, adapter-node, SQLite) and the **marketing site** (`src/routes-marketing/`, adapter-static, fully prerendered, no client JS, served by nginx).

Marketing site:

- **Tokens**: colours in `src/lib/styles/tokens.css` (light/dark via `data-theme`), exposed as Tailwind utilities in the `@theme` blocks of `src/app.css` (`bg-surface`, `text-fg-muted`, `max-w-page`, `text-body`…). Base classes (`fl-btn`, `fl-overline`, `fl-h2`…) are in `src/lib/styles/components.css`. The marketing site is always dark.
- **Site facts** (name, URLs, author, OG image): `src/lib/site.ts`. Don't repeat them in pages.
- **Layout**: `src/routes-marketing/+layout.svelte` renders the header and footer for every page.
- **Sections and UI**: `src/lib/landing/`.
- **Page data and SEO**: every page exports `metadata` (`PageMetadata` in `src/lib/site.ts`: `title`, `description`, `updated`, optional `noindex`) from `<script module>` and renders `<Seo {metadata} jsonLd={[…]} />`.
- **Sitemap**: generated from the page files by `src/routes-marketing/sitemap.xml/+server.ts`. Never edit a list of pages by hand.
- **Clean URLs**: `nginx.conf` serves `/page` from `page.html`. There is no redirects file yet; create one (see `zeromega-redirects`) the first time a published URL changes.
- **Language**: English only, no tracking.

Changelog: `CHANGELOG.md` covers the app only, not the marketing site. See "Releases and Changelog" in `README.md`.
