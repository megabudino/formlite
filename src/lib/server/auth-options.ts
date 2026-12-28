// better-auth options that don't depend on the environment, kept apart from auth.ts
// ($env, database) so tests can build a real better-auth instance with them.
import type { BetterAuthPlugin } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';

// better-auth 1.7 serves the OAuth callback of generic providers at /callback/<id>.
// Formlite has always told people to register /api/auth/oauth2/callback/<id> with their
// identity provider, so keep sending that redirect URI: existing provider registrations
// keep working after the upgrade. hooks.server.ts routes the old path to the new endpoint.
export const LEGACY_SSO_CALLBACK_PREFIX = '/oauth2/callback/';

export function legacySsoCallbackPath(providerId: string): BetterAuthPlugin {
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

// The better-auth URL for a request to /api/auth/oauth2/callback/<id> (the redirect URI
// registered with the identity provider): /api/auth/callback/<id>. Other URLs unchanged.
export function toBetterAuthUrl(requestUrl: string): string {
	const url = new URL(requestUrl);
	const legacyCallback = `/api/auth${LEGACY_SSO_CALLBACK_PREFIX}`;
	if (url.pathname.startsWith(legacyCallback)) {
		url.pathname = `/api/auth/callback/${url.pathname.slice(legacyCallback.length)}`;
	}
	return url.toString();
}

// Secure (__Secure-) cookies when the canonical URL is https. Without this, better-auth 1.7
// would pick them whenever NODE_ENV=production, and browsers drop them on plain http
// installs (e.g. a LAN address), which would make login fail silently.
export function secureCookiesFor(origin: string | undefined): boolean | undefined {
	const trimmed = origin?.trim();
	return trimmed ? trimmed.startsWith('https://') : undefined;
}
