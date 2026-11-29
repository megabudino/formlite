// Template for `src/lib/tracking/cookieconsent.ts`: the default banner,
// orestbida/cookieconsent v3 (npm `vanilla-cookieconsent`).
// Every choice, including the one already saved when a returning visitor opens a
// page, goes to walkerOS as consent. Adapt the texts (they must name what the
// site really uses) and the languages.
import * as CookieConsent from 'vanilla-cookieconsent';
import 'vanilla-cookieconsent/dist/cookieconsent.css';
import './cookieconsent.css'; // --cc-* variables mapped to the site's theme tokens
import { setMarketingConsent } from './index';

function sendConsent() {
	setMarketingConsent(CookieConsent.acceptedCategory('marketing'));
}

/** Language from the path when <html lang> doesn't follow the page (e.g. /en pages). */
export function runCookieConsent(pathname: string) {
	return CookieConsent.run({
		guiOptions: {
			consentModal: { layout: 'box', position: 'bottom left' },
			preferencesModal: { layout: 'box' }
		},
		categories: {
			necessary: { enabled: true, readOnly: true },
			marketing: {}
		},
		// onConsent also fires on every page load once a choice is saved.
		onConsent: sendConsent,
		onChange: sendConsent,
		language: {
			default: pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'it',
			translations: {
				it: {
					consentModal: {
						title: 'Cookie',
						description:
							'Usiamo cookie tecnici per far funzionare il sito e, con il tuo consenso, cookie di Google Ads per misurare le richieste che arrivano dai nostri annunci. <a href="/privacy">Privacy e cookie</a>',
						acceptAllBtn: 'Accetta tutti',
						acceptNecessaryBtn: 'Rifiuta',
						showPreferencesBtn: 'Gestisci preferenze'
					},
					preferencesModal: {
						title: 'Preferenze cookie',
						acceptAllBtn: 'Accetta tutti',
						acceptNecessaryBtn: 'Rifiuta tutti',
						savePreferencesBtn: 'Salva preferenze',
						closeIconLabel: 'Chiudi',
						sections: [
							{
								title: 'Cookie tecnici',
								description: 'Servono al funzionamento del sito e a ricordare le tue scelte.',
								linkedCategory: 'necessary'
							},
							{
								title: 'Marketing',
								description:
									'Google Ads: ci dice quali annunci portano a una richiesta di prenotazione o di contatto.',
								linkedCategory: 'marketing'
							},
							{ description: 'Dettagli nella pagina <a href="/privacy">Privacy e cookie</a>.' }
						]
					}
				},
				en: {
					consentModal: {
						title: 'Cookies',
						description:
							'We use technical cookies to run the site and, with your consent, Google Ads cookies to measure the requests that come from our ads. <a href="/privacy">Privacy and cookies</a>',
						acceptAllBtn: 'Accept all',
						acceptNecessaryBtn: 'Reject',
						showPreferencesBtn: 'Manage preferences'
					},
					preferencesModal: {
						title: 'Cookie preferences',
						acceptAllBtn: 'Accept all',
						acceptNecessaryBtn: 'Reject all',
						savePreferencesBtn: 'Save preferences',
						closeIconLabel: 'Close',
						sections: [
							{
								title: 'Technical cookies',
								description: 'Needed for the site to work and to remember your choices.',
								linkedCategory: 'necessary'
							},
							{
								title: 'Marketing',
								description: 'Google Ads: tells us which ads lead to a booking or contact request.',
								linkedCategory: 'marketing'
							},
							{ description: 'Details on the <a href="/privacy">Privacy and cookies</a> page.' }
						]
					}
				}
			}
		}
	});
}
