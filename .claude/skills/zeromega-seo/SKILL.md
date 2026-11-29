---
name: zeromega-seo
description: Technical SEO every page must have when it's created or changed, in a file-first site — title and description, canonical, robots/noindex, Open Graph, structured data (JSON-LD) by page type, headings, images, sitemap inclusion and redirects. Use when adding or editing any page, article, layout or head/meta component, when changing a URL, or when touching robots.txt or the sitemap. Not an audit and not copywriting.
---

# Technical SEO for every page

This is the baseline a page needs **when it's built**, not an audit. It builds
on the `zeromega-page-types` skill: SEO data is page data, so it lives **in the page
file** (frontmatter or exported `metadata`) and is turned into tags by one
shared place — the layout or a head/meta component. Never hand-write the same
tags page by page.

Before starting, check the project notes (`CLAUDE.md` / `AGENTS.md`) for the
site's head/meta component, sitemap, robots.txt and redirect mechanism.

## 1. Head tags

Every indexable page has:

| Tag | Rule |
| --- | --- |
| `<title>` | Unique across the site. ~50–60 characters, the page's subject first, brand last (`Subject — Brand` or the project's pattern). |
| `meta description` | Unique. ~120–160 characters, says what the page gives the reader. Not a keyword list. |
| `link rel="canonical"` | Absolute URL of the page itself, on the production domain, with the site's trailing-slash convention. Only points elsewhere when the page is a true duplicate. |
| `html lang` / `og:locale` | The page's language. In a multilingual site, plus `hreflang` alternates: follow the `zeromega-i18n` skill. |
| Open Graph + Twitter | `og:title`, `og:description`, `og:url` (= canonical), `og:type` (`website` for marketing, `article` for prose), `og:image` as an **absolute URL**, ~1200×630 or wider at the same ratio, with `og:image:alt`. |

Generate them from the page data through the shared component; if a page
needs a value the component doesn't support, extend the component.

## 2. Indexing

- **Pages that shouldn't be found** (thank-you pages, form steps, internal
  tools, previews): `robots: noindex` in the page data, and **excluded from the
  sitemap**. The sitemap must read the same flag, not a separate list.
- **Don't block a `noindex` page in `robots.txt`.** A disallowed page is never
  crawled, so the crawler never sees the `noindex`. Use `robots.txt` only for
  whole areas that must not be crawled at all (admin, API, assets you don't
  want fetched).
- The sitemap contains every indexable page and nothing else, with canonical
  URLs and a real `lastmod` (from the page data, not the build date, whenever
  the page has one).

## 3. URLs and redirects

- URLs are short, lowercase, hyphenated, in the site's language, and describe
  the content. No dates or IDs unless the content type needs them.
- **Changing or removing a URL that was ever published requires a permanent
  redirect** to the closest equivalent page, in the site's central redirects
  file — follow the `zeromega-redirects` skill.

## 4. Structured data (JSON-LD)

One `<script type="application/ld+json">` per entity, generated from the page
data. By page type:

| Page | Types |
| --- | --- |
| Home | `Organization` (or `LocalBusiness`) + `WebSite` |
| Service / marketing page | `Service` or `WebPage`, with `provider` pointing to the organization |
| Article, note, guide | `Article` (or `BlogPosting`) with `headline`, `description`, `image`, `datePublished`, `dateModified`, `author`, `publisher` |
| Case study | `Article`, plus `about` the client/project if useful |
| Any nested page | `BreadcrumbList` when the site shows breadcrumbs |
| Visible FAQ | `FAQPage`, only if the questions and answers are actually on the page |

- Values in JSON-LD must match what's visible on the page (title, dates,
  author). Don't mark up content that isn't there.
- Dates in ISO 8601. `dateModified` changes when the content changes, not on
  every build.
- Keep the organization's name, URL and logo identical everywhere — define them
  once and reuse.

## 5. Page content structure

- **Exactly one `<h1>`**, matching the page's subject (usually close to the
  title). Headings go in order (`h2` under `h1`, `h3` under `h2`) — pick levels
  by structure, and style them with classes if the look must differ.
- **Images**: meaningful `alt` on content images, `alt=""` on decorative ones;
  explicit `width`/`height` (or aspect ratio) to avoid layout shift; modern
  formats; `loading="lazy"` except for the main above-the-fold image.
- **Links**: descriptive anchor text (not "click here"); internal links use
  relative paths to the canonical URL; every new page is linked from at least
  one existing page (an index, a related page, the nav or the footer).
- Content is in the server-rendered HTML — don't load the main text or the
  links only on the client.

## Checklist

- [ ] SEO data is in the page file, and tags come from the shared component — nothing hand-written in the page.
- [ ] Unique title and description, canonical, OG with absolute image URL and alt.
- [ ] `noindex` pages are out of the sitemap and not blocked in `robots.txt`.
- [ ] A changed URL has a permanent redirect and updated internal links (see `zeromega-redirects`).
- [ ] JSON-LD of the right type, matching the visible content.
- [ ] One `h1`, ordered headings, alt text, image dimensions.
- [ ] The page is linked from somewhere on the site.
