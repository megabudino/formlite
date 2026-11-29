---
name: zeromega-page-types
description: Decide whether a page is a marketing page or prose content and build it accordingly, in a file-first site where the file tree is the source of truth — routes, page metadata, index pages and the sitemap all come from files, never from hand-kept lists or a database. Use when adding a page, an article, a case study or a new content type, when building an index/listing page, or when a page mixes persuasion and long-form text.
---

# Page types: marketing vs prose, file-first

## 0. The file-first assumption

This skill is for sites with no CMS and no database for content. **Files are
the content**, and everything else is derived from them at build time:

- **URL** = the file's location in the routes folder (in SvelteKit,
  `src/routes/<path>/+page.*`). No slug field, no routing table.
- **Page data** (title, description, date, image, type-specific fields) lives
  **in the page file**: frontmatter for Markdown, an exported `metadata` object
  for component pages. mdsvex exposes frontmatter as `metadata` too, so every
  consumer reads both the same way.
- **Index pages, the sitemap, feeds, related-content blocks** are built by
  globbing the files (in Vite: `import.meta.glob`) and reading their `metadata`.

Consequences:

- **Never keep a hand-written list of pages.** Adding a page = adding a file; it
  must show up everywhere it belongs with no other edit. If something forces
  you to update a list by hand, fix the derivation instead.
- **Removing or hiding a page** is done on the file too: delete/move it, or set
  a flag in its page data that every consumer respects. Moving a page changes
  its URL — add a redirect (see the project's redirect mechanism).
- **Page data must be complete and consistent** within a content type, because
  code reads it. A missing field is a bug in an index page, not a style issue.

Before starting, check the project notes (`CLAUDE.md` / `AGENTS.md`) and look at
existing pages of the same kind: which content types exist, their layouts, their
fields, and which files glob them.

## 1. Which type is this page?

Ask: **is the page's job to make someone act, or to make someone read?**

| | Marketing | Prose |
| --- | --- | --- |
| Job | Convince → one action (contact, sign up, download) | Inform, explain, tell a story |
| Shape | A sequence of designed sections | Continuous text with headings |
| Format | A component page (`+page.svelte`) built from sections | Markdown (`+page.md`, via mdsvex) rendered by a layout |
| Examples | Home, service pages, landing pages, the sign-up page of a lead magnet | Articles, notes, case studies, legal pages |
| Reuse | Sections and UI (see the `zeromega-design-system` skill) | The layout of its content type |

If the page seems to be both, see §5.

## 2. Prose pages

- **One folder per piece**, grouped by collection: `<collection>/<slug>/+page.md`.
  The slug is the folder name — short, lowercase, hyphenated, in the site's
  language.
- **A collection is a content type** and has **one layout**, chosen in the
  frontmatter (`layout: <name>`) or by the project's default. The layout owns
  everything that isn't running text: title block, author/date, cover image,
  SEO tags, structured data, the closing call to action.
- **A collection has one frontmatter schema.** Copy the fields from an existing
  piece of the same collection. Never add a field to a single piece: a new field
  is added to the schema — rendered by the layout or read by the index — and can
  be optional, but it belongs to the whole type.
- **Anything that isn't running text comes from the frontmatter and is
  rendered by the layout** — a lead, a results block, the call to action. If a
  piece needs a new element, it's a new schema field (see above).
- **Markdown stays content.** No component imports, no classes, no inline
  styles, no hand-written `<head>` tags.
- **Plain HTML only for media** (`<figure>`, `<img>`, `<video>`,
  `<figcaption>`), without classes or styles; the layout styles them.
- If a single piece truly needs something the layout can't express, see §5.

### A new content type

Create one when a kind of prose needs **different fields or a different
rendering** from every existing type (e.g. case studies have a client and
results; notes have neither). That means: a new layout, registered where the
project maps layout names (mdsvex config), a collection folder, and — if it's
listed somewhere — its index. Don't create one just for a different URL prefix.

## 3. Marketing pages

- Built as component pages from sections, following the `zeromega-design-system` skill.
- **They still expose their page data in the file**, so file-first consumers
  (sitemap, indexes) read it the same way they read prose frontmatter — in
  Svelte, from a module script:

  ```svelte
  <script module>
  	export const metadata = {
  		title: '…',
  		description: '…',
  		date: '2026-09-22'
  	};
  </script>
  ```

  The page passes that same object to the shared head/meta component (see the
  `zeromega-seo` skill) instead of repeating the values in markup.

## 4. Index and listing pages

- Built by globbing **every page file** of the collection — Markdown and
  component pages alike (e.g. `import.meta.glob('./*/+page.{md,svelte}', { eager: true })`)
  — and reading `metadata`. The URL is derived from the file path, never stored.
- Sort and filter in code (date, category, a draft/hidden flag), not by curating
  a list.
- Anything computed from the content (reading time, excerpt) is derived from
  the file, not typed into the page data.
- If the same glob-and-map logic is needed in a second place, extract it into a
  shared module rather than copying it.

## 5. Mixed pages

A page has one type. When it seems to need both, decide which job comes first
and keep that format; the other part adapts to it.

- **Marketing page that needs long text** (an FAQ, a methodology, a "how we
  work"): it stays a component page, and the text is one of its sections,
  placed as the `zeromega-design-system` skill says. If the text grows into something
  people would read on its own, it becomes a separate prose page, and the
  landing links to it.
- **Prose that needs to sell** (a case study ending in an offer, an article
  leading to a service): it stays Markdown. The call to action comes from the
  layout, chosen or configured by a frontmatter field — never written into the
  body.
- **Prose that needs a designed element the layout can't provide** (an
  interactive demo, a custom visual): first ask whether the element belongs to
  the whole content type — then it's a new schema field and layout feature. If
  it's truly unique to this piece, the piece becomes a component page that
  reuses the layout's look. It stays in its collection folder and exports the
  collection's fields as `metadata`, so indexes and the sitemap still find it.
- **A page that is both in equal parts** is usually two pages: the landing, and
  the article it links to.

## Checklist

- [ ] The page type was chosen by its job (act vs read), and the format follows.
- [ ] The URL comes from the file location; if an existing URL changed, a redirect exists.
- [ ] All page data is in the file (frontmatter or exported `metadata`), complete for its type.
- [ ] No hand-kept list was edited to make the page appear; it shows up in indexes and sitemap on its own.
- [ ] Markdown contains only text and plain media; everything else comes from the frontmatter through the layout.
