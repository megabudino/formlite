// Template for `src/lib/tracking/index.ts` (SvelteKit + walkerOS 4.x).
// Google Ads through walkerOS: Consent Mode v2 (advanced) and enhanced conversions.
// Browser only: the root layout imports this module in onMount.
//
// Adapt: the lead kinds (one per Ads conversion action), the form field names in
// trackLead, the default country prefix in toE164, and — for an official walkerOS
// CMP source — the `consent` source (see cmp.md).
import { startFlow } from '@walkeros/collector';
import { sourceBrowser } from '@walkeros/web-source-browser';
import { destinationGtag } from '@walkeros/web-destination-gtag';
import { ADS_CONVERSION_ID, ADS_LABELS } from './config';

type Elb = (event: string, data?: Record<string, string | boolean>) => unknown;

export type LeadKind = keyof typeof ADS_LABELS;

let elb: Elb | undefined;

/** One Ads conversion rule per lead kind. `name` is required: without it walkerOS sends nothing. */
function conversionRule(kind: LeadKind) {
	return {
		name: kind,
		settings: { ads: { label: ADS_LABELS[kind] } },
		data: { map: { transaction_id: 'data.id' } }
	};
}

export async function initTracking() {
	if (elb) return;

	const flow = await startFlow({
		sources: {
			// The page view initialises the destination: denied consent default,
			// then gtag.js and config, before the user has chosen anything.
			browser: { code: sourceBrowser, config: { settings: { pageview: true } } }
			// Official walkerOS CMP source, only if the site uses one (see cmp.md):
			// consent: { code: sourceUsercentrics }
		},
		destinations: {
			gtag: {
				code: destinationGtag,
				config: {
					// Advanced consent mode: no `consent` requirement here, so gtag.js
					// loads denied and sends cookieless pings until the user accepts.
					loadScript: true,
					settings: {
						como_advanced: true,
						ads: {
							conversionId: ADS_CONVERSION_ID,
							currency: 'EUR',
							enhancedConversions: { email: 'data.email', phone_number: 'data.phone' }
						}
					},
					// Event names are "<entity> <action>": `booking submit` → booking.submit.
					mapping: Object.fromEntries(
						(Object.keys(ADS_LABELS) as LeadKind[]).map((kind) => [
							kind,
							{ submit: conversionRule(kind) }
						])
					)
				}
			}
		}
	});

	elb = flow.elb as unknown as Elb;
}

/** The banner's choice, for Google's ad_storage, ad_user_data and ad_personalization. */
export function setMarketingConsent(granted: boolean) {
	elb?.('walker consent', { marketing: granted });
}

/**
 * A form sent successfully: one Google Ads conversion, with the user data for
 * enhanced conversions. Resolves once the conversion has been handed to gtag and
 * gtag.js has had a moment to send it — await it before a full-page navigation
 * (capped, so a blocked gtag.js never holds the user back).
 */
export async function trackLead(kind: LeadKind, values: Record<string, string>) {
	if (!elb) return;

	const data: Record<string, string> = { id: crypto.randomUUID() };
	const email = values.email?.trim().toLowerCase();
	const phone = toE164(values.telefono ?? '');
	if (email) data.email = email;
	if (phone) data.phone = phone;

	const sent = Promise.resolve(elb(`${kind} submit`, data)).then(() => wait(SEND_GRACE_MS));
	await Promise.race([sent, wait(MAX_WAIT_MS)]);
}

/** Time gtag.js gets to send the hit before a full-page navigation. */
const SEND_GRACE_MS = 400;
const MAX_WAIT_MS = 1500;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Google wants phone numbers in E.164 (+393331234567). Without a prefix, assume Italy. */
export function toE164(raw: string) {
	let phone = raw.trim().replace(/[^\d+]/g, '');
	if (phone.startsWith('00')) phone = `+${phone.slice(2)}`;
	if (!phone.startsWith('+')) phone = `+39${phone}`;
	return /^\+\d{8,15}$/.test(phone) ? phone : undefined;
}
