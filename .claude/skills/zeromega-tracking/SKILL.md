---
name: zeromega-tracking
description: Google Ads conversion tracking (and GA4, when the site has it) without Google Tag Manager — walkerOS with the gtag destination, Google Consent Mode v2 (advanced) driven by a cookie banner, and enhanced conversions from form data. Covers the banner (orestbida/cookieconsent by default; iubenda, Cookiebot, CookieYes, Usercentrics, OneTrust/CookiePro, CookieFirst), the privacy/cookie page, tests and verification in production. Use when replacing GTM, adding or changing a conversion, a cookie banner/CMP or consent handling, or when conversions or consent don't show up in Google Ads or Tag Assistant.
---

# Tracking: walkerOS instead of GTM

The site sends Google Ads conversions itself, from code, through
[walkerOS](https://www.walkeros.io) (npm, integrated mode). No GTM container:
what used to be tags, triggers and variables is a small module in the repo,
versioned and reviewed like the rest.

Before starting, check the project notes (`CLAUDE.md` / `AGENTS.md`) for: where the
tracking module lives, which forms are conversions, which banner (CMP) the site
uses, the Ads conversion ID and labels, and the GA4 measurement ID if any.
Ready-to-adapt files are in [`references/`](./references/).

**Migrating from GTM: inventory first.** Download every container the site loads
— including ones injected by a CMS plugin (e.g. GTM4WP on WordPress) or present
only on some pages — from `https://www.googletagmanager.com/gtm.js?id=GTM-…`
(the published JSON sits in `var data = {…}`). List every tag (`__awct` Ads
conversion, `__googtag` Google tag / GA4, `__gaawe` GA4 event, `__gclidw`
conversion linker, CMP templates…) with its trigger. Each one is ported or
dropped **on purpose** (§7 lists what has no equivalent). Removing a container
without this list silently loses whatever it did — GA4 included.

## 0. Shape

- **One module**, e.g. `src/lib/tracking/`:
  - `config.ts` — conversion ID and one label per conversion action
    ([template](./references/config.ts));
  - `index.ts` — `initTracking()`, `setMarketingConsent()`, `trackLead()`
    ([template](./references/tracking.ts));
  - the banner bridge — [`cookieconsent.ts`](./references/cookieconsent.ts) by
    default, or the CMP's bridge from [`cmp.md`](./references/cmp.md).
- **Started once, in the browser**, from the root layout: dynamic imports in
  `onMount` (nothing runs during SSR), **walkerOS first, then the banner**:

  ```svelte
  onMount(async () => {
  	const { initTracking } = await import('$lib/tracking');
  	const { runCookieConsent } = await import('$lib/tracking/cookieconsent');
  	await initTracking();
  	runCookieConsent(location.pathname);
  });
  ```

  The order matters: the "denied" default must be in place before the banner
  sends a returning visitor's saved choice.
- **No tags in `app.html`**: remove the GTM snippet and its `<noscript>` iframe.
- **Pages not rendered by the app count too.** If part of the site comes from
  elsewhere (a CMS behind a reverse proxy, a legacy section), start the same
  module there (e.g. a client island the proxy mounts on every page) and strip
  that source's own GTM, `gtag('consent', 'default', …)` and tracker scripts.
  One tracking setup and one consent default per page, whoever renders it.
  Packages: `@walkeros/collector`, `@walkeros/web-source-browser`,
  `@walkeros/web-destination-gtag` (+ the banner's).
- **Ads first.** GA4, if the site has (or had) it, is another block in the same
  destination (`settings.ga4`), not a second tool — see §8.

## 1. walkerOS setup — the traps

The gtag destination fails **silently** on each of these:

- **`loadScript: true`** on the destination. It's off by default: without it
  gtag.js is never loaded and nothing reaches Google.
- **Every Ads mapping rule needs `name`**, even with `settings.ads.label` set.
  Without `name` the conversion is dropped with no error (known walkerOS bug).
- **Advanced consent mode** = `settings.como_advanced: true` **and no
  `config.consent`** on the destination. With `consent: { marketing: true }`
  you get *basic* mode: gtag.js waits for consent, no cookieless pings, no
  conversion modelling, and the `gclid` of a visitor who browses before
  accepting is lost.
- **Keep `pageview: true`** on the browser source: the destination initialises
  on the first event, and that page view is what loads gtag.js with the denied
  default on page load. Unmapped events (the page view) send nothing to Ads.
- `enhancedConversions: { email: 'data.email', phone_number: 'data.phone' }`
  makes the destination send `allow_enhanced_conversions` on config and
  `gtag('set', 'user_data', …)` before every conversion. Google hashes the data
  in the browser.

## 2. Consent: one owner

**walkerOS is the only thing that talks Consent Mode to Google.** The banner
only tells walkerOS what the user chose: `elb('walker consent', { marketing })`.
walkerOS turns it into `gtag('consent', 'update', …)` for `ad_storage`,
`ad_user_data` and `ad_personalization`.

- **Turn off the CMP's own Google Consent Mode** (iubenda, Cookiebot, CookieYes
  and others emit it by default). Two owners means two defaults and
  conflicting updates.
- **Don't let the CMP block gtag.js**: walkerOS injects it from JS, and a CMP's
  automatic script blocking can catch it. In advanced mode gtag.js must load
  before consent — that's the point.
- The bridge must send the choice **on first decision, on every change, and on
  every page load** once a choice exists (returning visitors). Before any
  decision, send nothing: the denied default already covers it.
- Default banner: **orestbida/cookieconsent v3** (`vanilla-cookieconsent`),
  categories `necessary` (read-only) and `marketing`, themed through its
  `--cc-*` CSS variables mapped to the site's tokens (see the
  `zeromega-design-system` skill).
- Another CMP: official walkerOS source if there is one (Usercentrics,
  CookieFirst, CookiePro/OneTrust), otherwise a few lines of bridge (iubenda,
  Cookiebot, CookieYes). Both in [`cmp.md`](./references/cmp.md).

## 3. Conversions

- **One Ads conversion action per kind of lead** (booking, contact, quote…), one
  label each in `config.ts`, one mapping rule each.
- **Fire from code, after the send succeeded**: in the form's submit handler,
  once the request is confirmed (`response.ok`, or the send helper resolved
  without throwing), call `trackLead(kind, values)`. Never on button click,
  never on a "thank you" URL.
- **`await trackLead(…)` before leaving the page.** If the handler then
  navigates with a full page load (a thank-you page outside the app, a
  redirect), an un-awaited conversion can be cut off. The template resolves
  once gtag has had a moment to send, capped so a blocked gtag.js never holds
  the user back.
- **Remove thank-you-URL rules elsewhere**: GTM triggers, GA4 "Create event"
  rules (GA4 Admin → Events), Ads "page load" conversions on the same URL. Left
  in place they count every lead twice next to the coded one.
- **`transaction_id`**: a fresh `crypto.randomUUID()` per submission, so Google
  deduplicates retries.
- **Enhanced conversions data**: email trimmed and lowercased (omitted if
  empty), phone in **E.164** (`+393331234567`: strip spaces and symbols, `00` →
  `+`, add the country prefix when missing). Map the site's field names in
  `trackLead`.
- No `value` unless the business has a real one; currency defaults to EUR.

## 4. Privacy page and footer

- A **privacy and cookie page** (prose, see the `zeromega-page-types` skill)
  linked from the banner. It must name what the site really does: form data and
  purposes, legal bases, retention, recipients (form backend, hosting, Google
  Ads, fonts/maps/APIs loaded from third parties), the cookie table, transfers
  outside the EU, rights. The owner's legal details (name, address, VAT number,
  email) come from the client — never invented.
- In the footer of every page: a link to that page and a **"Cookie
  preferences"** control that reopens the banner (`data-cc="show-preferencesModal"`
  for cookieconsent; for other CMPs see [`cmp.md`](./references/cmp.md)).

## 5. Local tests

In a headless browser (Playwright with the system Chrome:
`chromium.launch({ channel: 'chrome' })`):

- **cookieconsent hides itself from automated browsers** (`hideFromBots`).
  In tests: `page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }))`.
  Leave the option on for real visitors.
- Mock the form endpoints (`page.route('**/api/…', r => r.fulfill({ status: 200, body: '{}' }))`).
- Read `window.dataLayer` (map each entry with `Array.from`). Expected order:
  1. `consent default` — all `denied`, with `wait_for_update`;
  2. `js`, then `config AW-…` with `allow_enhanced_conversions: true`;
  3. after a choice: `consent update` (`granted` or `denied`);
  4. on a form: `set user_data` (normalised email/phone), then `event conversion`
     with `send_to: AW-…/label` and `transaction_id`.
- Check the reject path too: the conversion still goes out, with no `_gcl_*`
  cookies.
- With a placeholder ID the hashed `em` parameter is **not** sent: gtag adds it
  only for a real account with enhanced conversions on. Verify it in production.

## 6. Verify in production

DevTools → Network, filter `google`, ad blockers off, open the site with
`?gclid=test`:

| Check | Expected |
| --- | --- |
| Before choosing | `gtag/js?id=AW-…` loads; no `_gcl_*` cookies |
| After accepting | `_gcl_au` (and `_gcl_aw` with a gclid) cookies |
| `pagead/conversion/<id>` after a form | `label` = the action's label |
| `gcs` | `G110`/`G111` accepted, `G100` rejected (still sent) |
| `gtm_ee` | `1` — enhanced conversions on in the tag |
| `em` | present (`tv.1~em.…`) — hashed user data sent |
| `gtm.js` | absent — no leftover GTM |

- **Tag Assistant** works without GTM: it reads the Google tag that walkerOS
  loads (consent states, `conversion`, `user_data`). It doesn't see walkerOS
  itself: if an event is missing there, look at `dataLayer`.
- **Two requests per conversion are normal**: `googleadservices.com/pagead/conversion`
  (the conversion) and `googleads.g.doubleclick.net/pagead/viewthroughconversion`
  (view-through and remarketing). Two separate `conversion` *events* would be a
  bug.
- `em` missing → enhanced conversions not enabled in Google Ads (Goals →
  Conversions → Settings → Enhanced conversions, method **Google tag**).
- In Google Ads: conversions move to "Recording" within hours; enhanced
  conversions and Consent Mode diagnostics show up after 2–3 days of traffic.

## 7. What not to add

- **No conversion linker**, no "Google tag" base tag, no remarketing tag: in
  GTM they exist because its Ads tags don't do it themselves. The `config`
  call made by walkerOS reads the `gclid`, writes the `_gcl_*` cookies (with
  consent) and sends remarketing signals.
- No cross-domain linker for a single-domain site.
- No second consent default from anywhere else (CMP, inline script, leftover
  GTM).

## 8. GA4 in the same destination

When the site has GA4 (or the old container had it: see the inventory above),
it goes in the **same gtag destination** — one gtag.js, one consent default.

```ts
settings: {
	como_advanced: true,
	// By default walkerOS ties analytics_storage to `functional`, which some CMPs
	// use for strictly necessary cookies: give GA4 its own consent group.
	como: {
		marketing: ['ad_storage', 'ad_user_data', 'ad_personalization'],
		analytics: ['analytics_storage']
	},
	// pageview: false — walkerOS's `page view` already reaches GA4 as `page_view`.
	ga4: { measurementId: GA4_MEASUREMENT_ID, pageview: false },
	ads: { /* as above */ }
}
```

The traps:

- **`ga4.pageview: false`**, or every page counts twice. The gtag destination
  forwards **every** event to GA4, not only mapped ones (snake-cased:
  `page view` → `page_view`), and the GA4 `config` sends its own page view on
  top. In-app navigations (SPA) come from GA4 enhanced measurement ("page
  changes based on browser history events", on by default); walkerOS does not
  emit a page view for them.
- **Every walkerOS event reaches GA4.** Lead events (`contact submit`) go out
  under the mapping rule's `name`: use it to keep the GA4 event name the old
  setup used (e.g. `name: 'contatto_ricevuto'`), so reports and key events keep
  working. The rule still needs `settings.ads.label` for Ads.
- **Consent**: the banner sends both groups —
  `elb('walker consent', { marketing, analytics })` — rename
  `setMarketingConsent` to `setConsent({ marketing, analytics })`. Banner
  categories: a `analytics` category for cookieconsent; purpose **4**
  (Measurement) for iubenda; `statistics` for Cookiebot; `analytics` for
  CookieYes.
- **GA4 property settings act client-side**: "Create event" and "Modify event"
  rules run inside gtag.js. Look for them (GA4 Admin → Events) when an event
  shows up that the code doesn't send.
- **One count per lead in Ads**: if Ads also imports the GA4 key event,
  keep only one of the two (the coded Ads conversion, with enhanced
  conversions) as **primary**.
- Update the privacy page: GA4 is a recipient with its own cookies (`_ga`,
  `_ga_<id>`).

Verify: `g/collect` requests to `G-…` — one `page_view` per page (and per in-app
navigation), the lead event once with `transaction_id`, `gcs` as for Ads; after
rejecting, `G100` and no `_ga` cookies.

## Checklist

- [ ] GTM snippet and `<noscript>` removed; no other tag in `app.html`.
- [ ] `loadScript: true`, `como_advanced: true`, no `config.consent`, `pageview: true`.
- [ ] Every Ads rule has `name` and `settings.ads.label`; labels in one config file.
- [ ] walkerOS starts before the banner; the banner sends the choice on load, decision and change.
- [ ] The CMP's own Consent Mode is off and it doesn't block gtag.js.
- [ ] `trackLead` only after a successful send, awaited before any full-page navigation, with `transaction_id`, lowercased email, E.164 phone.
- [ ] Privacy page linked from banner and footer; "Cookie preferences" reopens the banner.
- [ ] Tested locally (dataLayer order, accept and reject paths).
- [ ] In production: `label`, `gcs`, `gtm_ee=1` and `em` on the conversion request; enhanced conversions on in Google Ads.
- [ ] Migrating from GTM: every tag of every container listed and ported or dropped on purpose; thank-you-URL rules removed (GTM, GA4, Ads).
- [ ] Pages rendered outside the app (proxied CMS…) run the same module; their own GTM/consent scripts stripped.
- [ ] GA4 (if any): same destination, `ga4.pageview: false`, `como` with an `analytics` group, one `page_view` per page.
