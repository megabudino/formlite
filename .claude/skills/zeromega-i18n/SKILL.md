---
name: zeromega-i18n
description: Rules for multilingual sites — locale in the URL, translated slugs, one declared link between a page and its translation from which hreflang, the language switcher and the sitemap are derived, partial translations without dead ends, UI strings without one language leaking into another, html lang / og:locale / inLanguage, Intl formatting, and keeping translations in sync. Use when adding a language, translating a page or article, creating or editing a page or content file in a site that has more than one language, touching the language switcher, hreflang, the sitemap or a shared component that shows text.
---

# Internationalization (i18n)

A multilingual site is several sites that share code and know about each other.
Each language must work on its own (no dead ends, no text in the wrong
language), and every link between languages must be **declared once** and
derived everywhere else.

This builds on `zeromega-page-types` (page data lives in the page file),
`zeromega-seo` (head tags, sitemap) and `zeromega-redirects`.

Before starting, check the project notes (`CLAUDE.md` / `AGENTS.md`) for: the
languages and the default one, the URL scheme, the field that links a page to
its translation, where UI strings live, and which parts of the site are
translated. If the notes don't say and the code has a convention, follow the
code and add the missing note.

## 0. A translated site is often partial — and that's fine

Translating only part of the site (e.g. home, contact and the blog) is a normal
choice. What matters is that **each language is a complete site within its own
pages**:

- its navigation, footer and section blocks only link to pages that exist in
  that language;
- every translated collection has its own index in that language (a blog with
  translated articles but no translated index leaves them orphaned);
- a page that exists in one language only is simply not there in the other —
  no fallback that shows the original under the other language's URL, no
  machine-translated placeholder.

## 1. URLs

- **One URL per language version.** The language is in the path (`/en/…`), not
  in a cookie, a query string or the browser setting. Follow the project's
  scheme: usually the default language without prefix and the others with one.
- **Slugs are translated** into the page's language (`/it/servizi/sito-web` →
  `/en/services/website`), following `zeromega-seo`'s URL rules in that language.
- **No automatic redirect by browser language or IP.** Crawlers and users with
  a foreign browser could never reach the other version. At most, suggest the
  other language with a dismissible message.
- **Detect the language from the URL in one helper** (e.g. `localeFromPath()`),
  used by the layout, the hooks, the switcher and the components. Never repeat
  `pathname.startsWith('/en/')` checks around the code: they drift (`/en` vs
  `/en/`) and disagree.

## 2. One declared link between translations

The link "this page ↔ its translation" is **page data**, declared in the page
file (e.g. `translation: /en/notes/types-of-websites` in frontmatter, or the
exported metadata of a component page), **on both sides**.

Everything else is derived from it, never written by hand:

- the `hreflang` alternates in the head;
- the language switcher's targets;
- the sitemap alternates, if the sitemap has them.

So: no hardcoded pairs of paths in the layout, no `translation` prop repeated
in the footer of each page, no second table of equivalents. If a page type
can't declare the field yet (e.g. component pages without metadata), add it
there rather than special-casing the page in the layout.

When you add or change a translation link, **update the other side too** —
the link is always reciprocal. A one-sided link is a bug.

## 3. Translating a page

A translation is its own file, with the same structure as the original.

| Field | Rule |
| --- | --- |
| Title, description, headings, body | Translated and adapted, not word for word: it must read as written in that language. Keep the meaning and the claims. |
| Slug | Translated (§1). |
| Image | Usually shared (same file); the **alt text is translated**. |
| Categories, tags, enums | The value from that language's list, never the other language's word. |
| Publication date | The **original's** date: it's the same piece. The modified date follows edits to this file. |
| Internal links | Rewritten to the **same language's** page (`/contattaci` → `/en/contact`). If that page doesn't exist in this language, keep the words as plain text or drop the mention — **never link across languages** (the switcher is the only exception). |
| Structured data | `inLanguage` set to this language; `url` / `@id` = this version's URL. |
| Quotes, reviews, testimonials | If translated from another language, say so ("Reviews translated from Italian"). |

Then add the translation link on both files (§2).

## 4. Keeping translations in sync

- **Editing a page that has a translation**: apply the same change to the other
  language in the same task (a corrected fact, a removed section, a new link, a
  changed price). If you can't translate it properly, tell the user which
  translation is now behind — don't leave it silently.
- **Changing a translated slug**: redirect the old URL (`zeromega-redirects`)
  and update the `translation` field on the other side.
- **Deleting a page**: remove the `translation` link from its counterpart.

## 5. UI strings

Text that belongs to components (buttons, labels, form messages, footer,
"minutes to read", dates) is not page content, but it still has a language.

- A shared component **never hardcodes one language** and never relies on a
  default in the main language that the other pages must remember to override:
  the forgotten case leaks text in the wrong language.
- It receives the language (or reads it from the one helper, §1) and takes its
  strings from **one place per language**: the project's i18n library, or a
  small dictionary next to the component / in a shared `strings` file, keyed
  by language. Follow what the project already uses.
- A missing string is a bug to fix, not something to fall back silently.
- Section components that link to other pages must handle "no equivalent in
  this language" (no link, or the block hidden) rather than linking across
  languages.

## 6. SEO for each language

On top of `zeromega-seo`:

- **`<html lang>`** = the page's language, set by the layout (or hook) from the
  one helper. **`og:locale`** with the region form (`it_IT`, `en_US`).
- **Canonical**: every language version is canonical to itself. Never point a
  translation's canonical to the original.
- **hreflang**, on every indexable page that has at least one translation:
  - one `<link rel="alternate" hreflang="…">` per language version, **including
    the page itself**, with absolute canonical URLs;
  - an `x-default` pointing to the default-language version (or to a language
    chooser, if the site has one);
  - the same set on every version (reciprocal — derived from §2, it is);
  - none on `noindex` pages and none to pages that redirect or 404.
- **Codes**: language only (`it`, `en`) unless a version targets a specific
  country (`en-GB`); use one format consistently in hreflang and in
  `inLanguage` (`it-IT` / `en-US` style for JSON-LD).
- **Sitemap**: lists every indexable version of every language. If hreflang is
  in the head, that's enough; if the sitemap also has `xhtml:link` alternates,
  they come from the same declared link. Don't keep two diverging sources.

## 7. Formatting

Dates, numbers, currencies, lists and sorting follow the page's locale, through
`Intl` (or the project's helper) with the locale from §1:

- `new Intl.DateTimeFormat(locale, { dateStyle: 'long' })`, not a hardcoded
  `'it-IT'` in a component used by both languages;
- `Intl.NumberFormat` for numbers and prices (`1.234,50 €` vs `€1,234.50`);
- `localeCompare(other, locale)` for sorting.

Figures written inside content (e.g. `+94%`, `2,9×`) are content: write them in
that language's convention.

## 8. Adding a new language

1. Agree the scope with the user: which pages and collections get translated.
2. Add the language to the helper (§1), the string dictionaries (§5), the
   content config/CMS schema and the project notes.
3. For each translated collection: its index page in the new language.
4. Navigation and footer for the new language contain only translated pages.
5. Translate (§3), link both ways (§2), check (§9).

## 9. Verify

On a build or preview:

- every page with a `translation` is pointed back to by its counterpart;
- hreflang sets match on both sides and include self + `x-default`; none on
  `noindex` pages;
- `<html lang>`, `og:locale` and `inLanguage` match the URL's language;
- no internal link in one language's pages points to another language (grep
  the content and the rendered HTML: e.g. links without `/en/` inside `/en/`
  pages);
- the switcher on a translated page goes to its translation, and on an
  untranslated one to the other language's home (or nearest index);
- no text in the wrong language in shared components (footer, forms, dates,
  buttons).

## Checklist

- [ ] Language in the path; translated slug; no automatic language redirect.
- [ ] Language detected by one helper, not repeated path checks.
- [ ] Translation declared once in the page data, on both sides.
- [ ] hreflang, switcher and sitemap derived from that declaration.
- [ ] Internal links stay in the same language; no navigation to missing pages.
- [ ] Original publication date kept; image shared, alt translated; `inLanguage` set.
- [ ] Shared components take strings for the page's language; nothing hardcoded.
- [ ] Self-canonical per language; hreflang complete with self + `x-default`, only on indexable pages.
- [ ] Dates and numbers formatted with `Intl` and the page's locale.
- [ ] Edits applied to every translation, or the user told which one is behind.
