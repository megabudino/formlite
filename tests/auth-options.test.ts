import Database from 'better-sqlite3';
import test from 'node:test';
import assert from 'node:assert/strict';
import { betterAuth } from 'better-auth';
import { genericOAuth } from 'better-auth/plugins';
import { schema } from '../src/lib/schema.ts';
import { runMigrations } from '../src/lib/migrations/index.ts';
import {
	legacySsoCallbackPath,
	secureCookiesFor,
	toBetterAuthUrl
} from '../src/lib/server/auth-options.ts';

const SECRET = 'test-secret-test-secret-test-secret-123';

function memoryDb() {
	const db = new Database(':memory:');
	db.exec(schema);
	runMigrations(db);
	return db;
}

function createSsoAuth(origin: string) {
	return betterAuth({
		baseURL: origin,
		secret: SECRET,
		database: memoryDb(),
		logger: { disabled: true },
		plugins: [
			// Same provider shape as src/lib/auth.ts, without discovery (no network in tests).
			genericOAuth({
				config: [
					{
						providerId: 'oidc',
						clientId: 'formlite',
						clientSecret: 'secret',
						authorizationUrl: 'https://idp.test/authorize',
						tokenUrl: 'https://idp.test/token',
						userInfoUrl: 'https://idp.test/userinfo',
						scopes: ['openid', 'email', 'profile'],
						pkce: true,
						disableSignUp: true
					}
				]
			}),
			legacySsoCallbackPath('oidc')
		]
	});
}

test('SSO redirect URI stays /api/auth/oauth2/callback/<id>', async () => {
	const origin = 'https://forms.example.test';
	const auth = createSsoAuth(origin);
	const res = await auth.handler(
		new Request(`${origin}/api/auth/sign-in/social`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', origin },
			body: JSON.stringify({ provider: 'oidc', callbackURL: '/' })
		})
	);
	assert.equal(res.status, 200);
	const { url } = (await res.json()) as { url: string };
	const authorize = new URL(url);
	assert.equal(authorize.origin + authorize.pathname, 'https://idp.test/authorize');
	assert.equal(
		authorize.searchParams.get('redirect_uri'),
		`${origin}/api/auth/oauth2/callback/oidc`
	);
});

test('the registered redirect URI reaches better-auth’s callback endpoint', async () => {
	const origin = 'https://forms.example.test';
	assert.equal(
		toBetterAuthUrl(`${origin}/api/auth/oauth2/callback/oidc?code=c&state=s`),
		`${origin}/api/auth/callback/oidc?code=c&state=s`
	);
	// Everything else is passed through unchanged.
	for (const path of ['/api/auth/sign-in/social', '/api/auth/callback/oidc', '/api/auth/oauth2/link']) {
		assert.equal(toBetterAuthUrl(`${origin}${path}`), `${origin}${path}`);
	}

	// The rewritten URL is a real endpoint: an unknown state is rejected with a redirect to
	// the error page, not a 404.
	const auth = createSsoAuth(origin);
	const res = await auth.handler(
		new Request(toBetterAuthUrl(`${origin}/api/auth/oauth2/callback/oidc?code=c&state=unknown`))
	);
	assert.notEqual(res.status, 404);
	assert.equal(res.status, 302);
});

test('secureCookiesFor follows ORIGIN', () => {
	assert.equal(secureCookiesFor('https://forms.example.com'), true);
	assert.equal(secureCookiesFor('  https://forms.example.com  '), true);
	assert.equal(secureCookiesFor('http://192.168.1.20:3000'), false);
	assert.equal(secureCookiesFor('http://localhost:3000'), false);
	// ORIGIN not set: better-auth's own default (secure in production).
	assert.equal(secureCookiesFor(undefined), undefined);
	assert.equal(secureCookiesFor('   '), undefined);
});

async function sessionCookieNames(origin: string): Promise<string[]> {
	// No baseURL, like src/lib/auth.ts: better-auth takes it from the request.
	const auth = betterAuth({
		secret: SECRET,
		database: memoryDb(),
		logger: { disabled: true },
		emailAndPassword: { enabled: true },
		advanced: { useSecureCookies: secureCookiesFor(origin) }
	});
	const res = await auth.handler(
		new Request(`${origin}/api/auth/sign-up/email`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', origin },
			body: JSON.stringify({ email: 'a@example.com', password: 'password-123', name: 'A' })
		})
	);
	assert.equal(res.status, 200);
	return res.headers.getSetCookie().map((c) => c.split('=')[0]);
}

test('session cookies are __Secure- only when ORIGIN is https, even in production', async () => {
	const previous = process.env.NODE_ENV;
	process.env.NODE_ENV = 'production';
	try {
		const https = await sessionCookieNames('https://forms.example.test');
		assert.ok(https.length > 0);
		assert.ok(https.every((name) => name.startsWith('__Secure-')), https.join(','));

		const http = await sessionCookieNames('http://192.168.1.20:3000');
		assert.ok(http.length > 0);
		assert.ok(http.every((name) => !name.startsWith('__Secure-')), http.join(','));
	} finally {
		process.env.NODE_ENV = previous;
	}
});
