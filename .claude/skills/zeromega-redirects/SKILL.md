---
name: zeromega-redirects
description: Manage URL redirects from one central file — adding a rule when a page moves, is renamed or is deleted, avoiding redirect chains, moving whole folders with prefix rules, keeping query strings, updating internal links, and verifying the result. Use whenever a published URL changes or disappears, when renaming or moving a route folder, or when editing the redirects file or the code that applies it.
---

# Redirects

## 0. One central file, the only source

All redirects of the site live in **one file** (e.g. `redirects.yaml`), read by
one piece of code that applies them (a server hook, middleware, or generated
host config). Nothing else declares redirects:

- no redirect fields in page data (`aliases`, `redirect_from`, …), even if a
  framework or tool supports them;
- no one-off redirects in route files, server config or the hosting dashboard.

Why central, even in a file-first site: a deleted page has no file left to hold
its redirect, and chains can only be spotted when every rule is in one place.

Before starting, check the project notes (`CLAUDE.md` / `AGENTS.md`) for where the
file is and what rule fields it supports. If redirects already exist elsewhere,
move them into the central file rather than adding to the other place.

## 1. When a rule is needed

Any URL that was ever published (live, indexed, shared, linked from ads or
emails) and now changes or disappears:

- **Renamed or moved page** → rule from the old URL to the new one.
- **Deleted page** → rule to the closest equivalent page (the collection index,
  the parent service, a replacement article). If there is truly no equivalent,
  let it 404 (or `410 Gone`) — **never redirect everything to the home page**.
- **Moved folder with children** → one **prefix rule** for the whole folder
  (old prefix → new prefix, rest of the path carried over), not one rule per
  child. A list that grows with every article is a hand-kept list.

A page that was never published doesn't need a rule.

## 2. Writing a rule

- **Permanent by default**: `301` (or `308`). Temporary (`302`/`307`) only for
  something that will come back, and say so in a comment.
- **Paths, not full URLs**, for internal redirects, normalised the way the site
  normalises them (no trailing slash if the site has none). The code applying
  the rules must treat `/old` and `/old/` the same.
- **Keep the query string**: the redirect must carry `?utm_…`, `gclid` and any
  other parameters to the destination, or tracking and attribution break.
- **A comment on non-obvious rules**: why the move happened (e.g. "notes moved
  from /projects to /notes"), so nobody deletes or "fixes" them later.
- Exact rules win over prefix rules, so a single page can be sent elsewhere
  than the rest of its old folder.

## 3. No chains, no loops

A redirect goes **straight to the final destination**, in one hop.

- When you move a page that is already the target of other rules, **update
  those rules** to point to the new URL too. Search the file for the old URL as
  a `to` value, not only as a `from`.
- The destination must be a real page that answers `200` — never another
  redirect, never itself.
- **Never delete an old rule** because it "looks obsolete": old URLs keep
  arriving from backlinks, bookmarks and search results for years.

## 4. Around the rule

- **Update internal links** to the new URL everywhere (pages, Markdown,
  components, navigation, footer, structured data). Internal links must never
  rely on a redirect.
- The sitemap must list only the new URL; if it's derived from files, moving
  the file is enough — check it.
- Canonical tags and JSON-LD `url`/`@id` of the moved page must use the new URL.

## 5. Verify

After changing rules, request each old URL (dev server or preview build) and
check:

- status is the intended one (`301`/`308`), with a single hop to the final URL;
- the destination answers `200`;
- a query string on the old URL arrives at the destination;
- with a trailing slash, the old URL behaves the same.

For example: `curl -sI "http://localhost:5173/old-path/?utm_source=test"` and read
the status and `location` headers.

## Checklist

- [ ] The rule is in the central redirects file, nowhere else.
- [ ] Permanent status, path-only, trailing slash handled, query string kept.
- [ ] No chains: rules that pointed to the old URL now point to the final one.
- [ ] A moved folder uses one prefix rule, not one rule per page.
- [ ] Internal links, canonical and structured data use the new URL.
- [ ] Old URLs verified: one hop, destination `200`.
