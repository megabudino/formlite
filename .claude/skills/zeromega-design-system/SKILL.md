---
name: zeromega-design-system
description: Keep a front-end codebase's UI orderly without over-abstracting — design tokens instead of hand-written values, UI that stays next to the only page using it, and extraction into a shared component on the second use. Use before creating or editing a page or a shared component, or before adding colours, spacing or fonts, in any web project (examples are SvelteKit + Tailwind; the rules apply to any framework).
---

# Components and design system

Goal: **no code written twice, but no components split away from the only page
that uses them.** A piece of UI is born where it's needed and becomes shared
only when it's needed a second time.

## 0. Learn the project first

Before applying the rules below, find out how *this* project answers them.
Check `CLAUDE.md` / `AGENTS.md` for project notes, then look for:

- **Where tokens are defined** — a Tailwind config or `@theme` block, a CSS file
  of custom properties, a tokens JSON… Note any theming mechanism (dark mode,
  per-section or per-brand overrides via a data attribute or class).
- **Where shared components live** — e.g. `src/lib/components/`,
  `src/components/`. Follow existing subfolders if there are any.
- **Other sources of reusable UI** — a section/block system, a CMS template
  folder, form definitions, an icon set. These count as "already exists" (§5).

If the project already has a convention that contradicts this skill, follow the
project and mention the difference instead of reorganising unasked.

## 1. Tokens: never hand-written values

Colours, fonts, radii, shadows and the spacing scale come from the project's
tokens and nowhere else.

- No hex, `rgb()`, or arbitrary utility classes like `bg-[#111827]` in markup.
  If the value doesn't exist as a token, add the token first (in every theme or
  variant the project has), then use it.
- Name tokens by **role** (`surface`, `accent`, `text-muted`, `on-accent`), not
  by look (`dark-gray`, `blue-600`). Text on an accent fill uses the matching
  "on-accent" token, never a hard-coded white or black.
- Spacing and sizes follow the scale. An arbitrary value is fine only when it's
  genuinely one-off (an illustration, an animation), not for "almost 24px".

## 2. Where a piece of UI lives

| Situation | Where |
| --- | --- |
| Used on one page only, a few lines | Directly in the page file |
| Repeated **within the same file** | A local template construct in that file — Svelte snippet (`{#snippet name(args)}` + `{@render name(…)}`), a small component in the same module in React/Vue, a partial/macro in a template language |
| Used on one page only, but large or with its own logic | A file **next to the page** (in SvelteKit: `src/routes/<page>/PieceName.svelte` — files without `+` don't become routes) |
| Used in **two or more places** — a primitive (button, card, heading, badge, input) | `<components>/ui/` |
| Used in two or more places — a whole section (hero, CTA block, testimonials) | `<components>/sections/` |
| Already exists somewhere in the project | Reuse it, see §5 |

`<components>` is the project's shared-components folder. Create `ui/` and
`sections/` on the first extraction if they don't exist; don't move existing
components into them unasked.

## 3. Extract on the second use

When a piece that lives in one page is needed in another:

1. **Move, don't copy.** The piece goes into `ui/` or `sections/` and the
   original page imports it from there. In the end there is exactly one copy.
2. **Props only for what actually differs between the uses.** No props "for
   later", no variants nobody uses. Pass markup as children/slots/snippets, text
   and data as props.
3. **Theme-driven values aren't props.** If a colour changes per theme, section
   or brand, it comes from the tokens through the surrounding context, not from
   a `color` prop.
4. **Accept a `class` (or `className`) and merge it** with the internal
   classes, instead of adding style props one by one.

Something similar but not identical is not a reason to duplicate it: try a prop
or a slot first. If the two versions genuinely diverge, keep them separate —
that's fine.

## 4. Don't abstract early

- A single use never justifies a shared component, a generic wrapper or a
  config object.
- Don't build a component library ahead of need: primitives appear in `ui/` as
  pages actually share them.
- Prefer composition (children/slots) over a growing list of boolean props. More
  than two or three booleans that combine is a sign to split the component.

## 5. Before writing

Search for something identical or close:

- the shared-components folder
- any other reusable-UI source found in §0
- the other pages — the piece you're about to write may already exist in one of
  them: that's the moment to extract it (§3)

## Checklist

- [ ] No hand-written colours, fonts or sizes: tokens only.
- [ ] Every piece sits at the right level of the table in §2.
- [ ] No markup block duplicated across pages; if there was one, it's now shared.
- [ ] Shared components have only the props actually used.
- [ ] Existing reusable UI was reused, not rewritten.
