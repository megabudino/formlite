import { betterAuth, type BetterAuthOptions, type BetterAuthPlugin } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';
import { genericOAuth } from 'better-auth/plugins';
import { env } from '$env/dynamic/private';
import { getDb } from '$lib/db';
import { getProviderPicture, getSsoConfig, isPasswordLoginEnabled } from '$lib/server/sso';
import { CLIENT_IP_HEADER } from '$lib/server/client-ip';

let _auth: ReturnType<typeof betterAuth> | null = null;

// Parses a comma-separated list of origins. Accepts full origins
// (https://example.com) or wildcard patterns (https://*.example.com).
// ORIGIN is included as a fallback so the canonical domain is always trusted.
function parseTrustedOrigins(): string[] {
	const sources = [env.TRUSTED_ORIGINS, env.ORIGIN];
	const seen = new Set<string>();
	for (const raw of sources) {
		if (!raw) continue;
		for (const value of raw.split(',')) {
			const trimmed = value.trim();
			if (trimmed) seen.add(trimmed);
		}
	}
	return [...seen];
}

// better-auth 1.7 serves the OAuth callback of generic providers at /callback/<id>.
// Formlite has always told people to register /api/auth/oauth2/callback/<id> with their
// identity provider, so keep sending that redirect URI: existing provider registrations
// keep working after the upgrade. hooks.server.ts routes the old path to the new endpoint.
export const LEGACY_SSO_CALLBACK_PREFIX = '/oauth2/callback/';

function legacySsoCallbackPath(providerId: string): BetterAuthPlugin {
	const callbackPath = `${LEGACY_SSO_CALLBACK_PREFIX}${providerId}`;
	const apply = (providers: unknown[]) => {
		for (const provider of providers) {
			const p = provider as { id?: unknown; callbackPath?: string } | null;
			if (p && typeof p === 'object' && p.id === providerId) p.callbackPath = callbackPath;
		}
	};
	return {
		id: 'formlite-legacy-sso-callback',
		init: (ctx) => {
			apply(ctx.socialProviders);
		},
		hooks: {
			// The provider is rebuilt on a later request when discovery failed at startup.
			before: [
				{
					matcher: (context) =>
						context.path === '/sign-in/social' || !!context.path?.startsWith('/callback/'),
					handler: createAuthMiddleware(async (ctx) => {
						apply(ctx.context.socialProviders);
					})
				}
			]
		}
	};
}

function getSsoPlugins(): NonNullable<BetterAuthOptions['plugins']> {
	const sso = getSsoConfig();
	if (!sso) return [];

	return [
		genericOAuth({
			config: [
				{
					providerId: sso.providerId,
					discoveryUrl: sso.discoveryUrl,
					clientId: sso.clientId,
					clientSecret: sso.clientSecret,
					authentication: sso.tokenAuthMethod,
					scopes: ['openid', 'email', 'profile'],
					pkce: true,
					// Invite only: SSO logs in existing users, it never creates new ones.
					disableSignUp: true,
					mapProfileToUser: (profile) => ({
						name: String(profile.name || profile.preferred_username || profile.email || ''),
						// Linking to an existing account by email requires a verified email.
						emailVerified: profile.email_verified === true
					})
				}
			]
		}),
		legacySsoCallbackPath(sso.providerId)
	];
}

// Secure (__Secure-) cookies when the canonical URL is https. Without this, better-auth 1.7
// would pick them whenever NODE_ENV=production, and browsers drop them on plain http
// installs (e.g. a LAN address), which would make login fail silently.
function useSecureCookies(): boolean | undefined {
	const origin = env.ORIGIN?.trim();
	return origin ? origin.startsWith('https://') : undefined;
}

function getAuthConfig(): BetterAuthOptions {
	return {
		database: getDb(),
		trustedOrigins: parseTrustedOrigins(),
		advanced: {
			useSecureCookies: useSecureCookies(),
			// Client IP set by hooks.server.ts from SvelteKit's resolved address (honours
			// ADDRESS_HEADER / XFF_DEPTH). Without it, better-auth 1.7 rate limits every
			// request it can't attribute to an IP in one shared bucket.
			ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] }
		},
		emailAndPassword: {
			enabled: isPasswordLoginEnabled(),
			disableSignUp: true,
			minPasswordLength: 8
		},
		session: {
			cookieCache: {
				enabled: true,
				maxAge: 5 * 60 // 5 minutes
			}
		},
		databaseHooks: {
			session: {
				create: {
					// On SSO logins: remember the id_token on the session (for logout) and
					// take the profile picture from the provider.
					after: async (session, ctx) => {
						const sso = getSsoConfig();
						if (!sso || !ctx?.path?.startsWith('/callback/')) return;
						const db = getDb();
						const row = db
							.prepare(
								'SELECT idToken, accessToken FROM account WHERE userId = ? AND providerId = ?'
							)
							.get(session.userId, sso.providerId) as
							| { idToken: string | null; accessToken: string | null }
							| undefined;
						const idToken = row?.idToken ?? null;
						db.prepare('UPDATE session SET oidcIdToken = ? WHERE id = ?').run(idToken, session.id);

						const picture = await getProviderPicture(sso, idToken, row?.accessToken ?? null);
						if (picture !== undefined) {
							db.prepare(`UPDATE user SET image = ?, updatedAt = datetime('now') WHERE id = ?`).run(
								picture,
								session.userId
							);
						}
					}
				}
			}
		},
		// Send OAuth errors (e.g. SSO user not found) back to the login page.
		onAPIError: { errorURL: '/auth/login' },
		plugins: getSsoPlugins()
	};
}

export function getAuth() {
	if (!_auth) {
		_auth = betterAuth(getAuthConfig());
	}
	return _auth;
}

export const auth = new Proxy({} as ReturnType<typeof betterAuth>, {
	get(_, prop) {
		return (getAuth() as unknown as Record<string | symbol, unknown>)[prop];
	}
});
