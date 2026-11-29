# Connecting a cookie banner (CMP) to walkerOS

Whatever the banner, the contract is the same (see SKILL.md §2):

1. **walkerOS owns Consent Mode.** Turn off the CMP's own Google Consent Mode
   output, or there will be two defaults and conflicting updates.
2. **The CMP must not block gtag.js.** In advanced mode it loads before consent.
3. **Bridge the marketing/advertising category** to
   `setMarketingConsent(granted)` (`elb('walker consent', { marketing })`):
   on page load once a choice exists, on the first choice, on every change.
   Before any choice send nothing — the denied default covers it.
4. **walkerOS starts first.** Load or initialise the CMP from the same
   `onMount`, after `await initTracking()`, so a returning visitor's update
   never precedes the default.

Sending the same state twice is harmless (it's just another `consent update`).

Google does **not** require a Google-certified CMP for advertisers (Ads
conversion tracking only): any banner works as long as Consent Mode v2 signals
reach Google. Certification is required only for publishers (AdSense, Ad
Manager, AdMob).

| CMP | How | Turn off its Consent Mode | Blocking |
| --- | --- | --- | --- |
| orestbida/cookieconsent (default) | [`cookieconsent.ts`](./cookieconsent.ts) | — (it has none) | — |
| Usercentrics | `@walkeros/web-source-cmp-usercentrics` | in the Usercentrics admin | test it |
| CookiePro / OneTrust | `@walkeros/web-source-cmp-cookiepro` | in the OneTrust admin | test it |
| CookieFirst | `@walkeros/web-source-cmp-cookiefirst` | in the CookieFirst admin | test it |
| iubenda | bridge below (site widget preferred) | `googleConsentMode: false` | autoblocking: see below |
| Cookiebot | bridge below | `data-consentmode="disabled"` | `data-blockingmode="none"` |
| CookieYes | bridge below | "Support GCM" off | test it |

"Test it" = not documented: on the first site that uses that CMP, confirm in
DevTools that `gtag/js?id=AW-…` loads **before** any choice and that
`dataLayer` holds **one** `consent default` (walkerOS's). Then update this file.

## Official walkerOS sources

Usercentrics, CookiePro/OneTrust and CookieFirst have a walkerOS source: no
bridge to write, add it to `startFlow` next to the browser source.

```ts
import { sourceUsercentrics } from '@walkeros/web-source-cmp-usercentrics';
// or sourceCookiePro from '@walkeros/web-source-cmp-cookiepro'
// or sourceCookieFirst from '@walkeros/web-source-cmp-cookiefirst'

sources: {
	browser: { code: sourceBrowser, config: { settings: { pageview: true } } },
	consent: { code: sourceUsercentrics }
}
```

- They listen to the CMP's own events, read the saved state on load, and by
  default publish only explicit decisions (`explicitOnly: true`).
- Default category maps send the advertising category to `marketing`
  (Usercentrics `marketing`, OneTrust `C0004`/`C0005`, CookieFirst
  `advertising`). Override with `settings.categoryMap` if the CMP was
  configured with other names.
- CookiePro and CookieFirst map their *necessary* category to walkerOS
  `functional`, which walkerOS ties to `analytics_storage` by default. Harmless
  with Ads only; if GA4 is added, set a custom `como` map (SKILL.md §8).
- The CMP's script tag itself still goes in the page as its vendor documents.

## iubenda (Privacy Controls and Cookie Solution)

Docs: [advanced configuration](https://www.iubenda.com/en/help/1205-how-to-configure-your-cookie-solution-advanced-guide),
[Google Consent Mode](https://www.iubenda.com/en/help/27137-google-consent-mode).

- **`googleConsentMode: false`** — required. Its default (`null`) turns
  iubenda's Consent Mode on automatically as soon as it finds `dataLayer` or
  `gtag`, which walkerOS creates.
- **`perPurposeConsent: true`**; purpose **5 = Marketing** (advertising,
  remarketing), **4 = Measurement** (GA4, if the site has it — see SKILL.md §8).
- Read the state with `_iub.cs.api.getPreferences().purposes` inside the
  callbacks (the callbacks' own argument isn't documented field by field).
  `isConsentGiven()` doesn't work with per-purpose consent.
- `onReady` covers page load (returning visitor); `onPreferenceExpressed`
  covers first choice and changes. On a first choice both fire, so walkerOS
  gets two identical `consent update`s: harmless, not a bug.
- **Autoblocking** (`cs.iubenda.com/autoblocking/<site-id>.js`): new installs
  block Google services until consent (basic mode). Either leave the
  autoblocking script out, or enable "Do not block Google's services that
  adhere to Consent Mode" in the iubenda dashboard — then test that gtag.js
  loads before consent.
- Reopen preferences from the footer: an element with class
  `iubenda-cs-preferences-link` (a `<button>`, not `<a href="#">`).
- **Migrating from GTM**: iubenda is often loaded *by* the GTM container (the
  "iubenda Privacy Controls and Cookie Solution" template). Removing GTM removes
  the banner too: the bridge below must load it.

### Which embed: the site widget (preferred) or `iubenda_cs.js`

The dashboard gives one of two embeds; look for it in the site's current code or
GTM container:

- **Site widget** — `https://embeds.iubenda.com/widgets/<public-id>.js`. Today's
  default. It carries the dashboard configuration (`_iub.csSiteConf`: banner
  options, languages) and the consent database keys. **Prefer it whenever the
  site has one**: load it and override only what the bridge needs. Rewriting the
  configuration in code would duplicate the dashboard, stop dashboard changes
  from taking effect, and risk losing the consent database.
- **Classic** — `https://cdn.iubenda.com/cs/iubenda_cs.js` with the whole
  `_iub.csConfiguration` (siteId, cookiePolicyId, banner options…) written in
  code. Only for sites without a widget.

The widget merges `_iub.csConfiguration` **over** the dashboard configuration,
so values set before it loads win. This is not documented by iubenda: it was
read in the widget's code and verified on one site (Cookie Solution 1.109.0).
On every new site, check in DevTools that `dataLayer` holds **one**
`consent default` (walkerOS's) and that a choice produces `consent update`.

```ts
// src/lib/tracking/iubenda.ts — call runIubenda() after await initTracking()
import { setMarketingConsent } from './index';

// From the site's embed code (iubenda dashboard → Embedding).
const WIDGET_URL = 'https://embeds.iubenda.com/widgets/<public-id>.js';

/** iubenda purpose 5 = Marketing (advertising, remarketing). */
const MARKETING_PURPOSE = '5';

type IubApi = {
	isPreferenceExpressed(): boolean;
	getPreferences(): { purposes?: Record<string, boolean> };
};
type Iub = unknown[] & { csConfiguration?: Record<string, unknown>; cs?: { api?: IubApi } };

function sync() {
	const api = (window as unknown as { _iub?: Iub })._iub?.cs?.api;
	if (!api?.isPreferenceExpressed()) return; // no choice yet: the default stands
	setMarketingConsent(Boolean(api.getPreferences().purposes?.[MARKETING_PURPOSE]));
}

export function runIubenda() {
	const w = window as unknown as { _iub?: Iub };
	if (document.querySelector(`script[src="${WIDGET_URL}"]`)) return;

	w._iub = w._iub || ([] as unknown as Iub);
	// Only the overrides: everything else comes from the dashboard.
	w._iub.csConfiguration = {
		...w._iub.csConfiguration,
		perPurposeConsent: true,
		googleConsentMode: false, // walkerOS emits Consent Mode
		callback: { onReady: sync, onPreferenceExpressed: sync }
	};

	const s = document.createElement('script');
	s.src = WIDGET_URL;
	s.async = true;
	document.head.appendChild(s);
}
```

Classic embed, for a site without a widget — same `sync`, full configuration in
code:

```ts
export function runIubendaClassic(siteId: number, cookiePolicyId: number, lang: 'it' | 'en') {
	const w = window as unknown as { _iub?: Iub };
	w._iub = w._iub || ([] as unknown as Iub);
	w._iub.csConfiguration = {
		siteId,
		cookiePolicyId,
		lang,
		perPurposeConsent: true,
		googleConsentMode: false, // walkerOS emits Consent Mode
		callback: { onReady: sync, onPreferenceExpressed: sync }
		// …banner options from the iubenda dashboard's embed code
	};
	// Add here, in order, any other script of the dashboard's embed code
	// (except autoblocking, see above), then the Cookie Solution itself:
	const s = document.createElement('script');
	s.src = 'https://cdn.iubenda.com/cs/iubenda_cs.js';
	s.async = true;
	document.head.appendChild(s);
}
```

With GA4 the bridge sends both purposes — see SKILL.md §8.

## Cookiebot

Docs: [developer](https://www.cookiebot.com/en/developer/).

- **`data-consentmode="disabled"`** — Cookiebot sends Consent Mode by default.
- **`data-blockingmode="none"`** (or omit it). Auto mode blocks cookies until
  consent and may catch gtag.js.
- `CookiebotOnConsentReady` fires on load with a saved choice, on first choice
  and on changes; it doesn't fire before a choice.
- Reopen preferences: `Cookiebot.renew()`.

```ts
// src/lib/tracking/cookiebot.ts — call runCookiebot() after await initTracking()
import { setMarketingConsent } from './index';

type Cookiebot = { consent: { marketing: boolean }; renew(): void };

export function runCookiebot(cbid: string, culture: 'it' | 'en') {
	window.addEventListener('CookiebotOnConsentReady', () => {
		const cb = (window as unknown as { Cookiebot?: Cookiebot }).Cookiebot;
		setMarketingConsent(Boolean(cb?.consent.marketing));
	});
	const s = document.createElement('script');
	s.id = 'Cookiebot';
	s.src = 'https://consent.cookiebot.com/uc.js';
	s.dataset.cbid = cbid;
	s.dataset.culture = culture;
	s.dataset.blockingmode = 'none';
	s.dataset.consentmode = 'disabled'; // walkerOS emits Consent Mode
	document.head.appendChild(s);
}
```

## CookieYes

Docs: [banner events](https://www.cookieyes.com/documentation/events-on-cookie-banner-interactions/),
[getCkyConsent](https://www.cookieyes.com/documentation/retrieving-consent-data-using-api-getckyconsent/),
[Consent Mode](https://www.cookieyes.com/documentation/implementing-google-consent-mode-using-cookieyes/).

- Turn **"Support GCM" off** in the CookieYes dashboard (not confirmed by the
  docs that it stops every push: check `dataLayer`).
- Category for Ads: `advertisement` (always the default slug, even if renamed in
  the UI).
- On load: `cookieyes_banner_load` (some docs say `cookieyes_banner_loaded`:
  listen to both) with `detail.isUserActionCompleted` and `detail.categories`.
  On choice/change: `cookieyes_consent_update` with `detail.accepted`.
- With the WordPress plugin these events work only when connected to the web
  app.

```ts
// src/lib/tracking/cookieyes.ts — call after await initTracking(); the CookieYes
// script tag is added as the dashboard says.
import { setMarketingConsent } from './index';

type CkyState = { isUserActionCompleted?: boolean; categories?: Record<string, boolean> };

export function bridgeCookieYes() {
	const onLoad = (e: Event) => {
		const c = (e as CustomEvent<CkyState>).detail;
		if (c?.isUserActionCompleted) setMarketingConsent(Boolean(c.categories?.advertisement));
	};
	document.addEventListener('cookieyes_banner_load', onLoad);
	document.addEventListener('cookieyes_banner_loaded', onLoad);
	document.addEventListener('cookieyes_consent_update', (e) => {
		const accepted = (e as CustomEvent<{ accepted: string[] }>).detail.accepted;
		setMarketingConsent(accepted.includes('advertisement'));
	});
	// The banner may have loaded before these listeners.
	const get = (window as unknown as { getCkyConsent?: () => CkyState }).getCkyConsent;
	const now = get?.();
	if (now?.isUserActionCompleted) setMarketingConsent(Boolean(now.categories?.advertisement));
}
```

## Any other CMP

Find in its docs: (1) how to turn off its Google Consent Mode, (2) whether its
blocking can be kept off gtag.js, (3) an event or callback that fires on load
with a saved choice and on every decision, and a getter for the advertising
category. Write a bridge like the ones above and add a row to the table.
