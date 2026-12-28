import Database from 'better-sqlite3';
import test from 'node:test';
import assert from 'node:assert/strict';
import { betterAuth } from 'better-auth';
import { schema } from '../src/lib/schema.ts';
import { runMigrations } from '../src/lib/migrations/index.ts';
import {
	CLIENT_IP_HEADER,
	isProxyNetworkAddress,
	resolveClientIp,
	withClientIp
} from '../src/lib/server/client-ip.ts';

const ORIGIN = 'http://formlite.test';

const noAddress = () => {
	throw new Error('no address');
};

test('resolveClientIp: with ADDRESS_HEADER, uses the adapter address, not X-Forwarded-For', () => {
	const headers = new Headers({ 'x-forwarded-for': '203.0.113.9' });
	assert.equal(
		resolveClientIp(headers, () => '198.51.100.7', true),
		'198.51.100.7'
	);
	assert.equal(resolveClientIp(headers, noAddress, true), null);
});

test('resolveClientIp: without ADDRESS_HEADER, single X-Forwarded-For, else socket address', () => {
	const socket = () => '10.0.0.2';
	assert.equal(
		resolveClientIp(new Headers({ 'x-forwarded-for': '203.0.113.9' }), socket, false),
		'203.0.113.9'
	);
	// Several entries (e.g. Cloudflare in front of the proxy) or garbage: not trusted.
	assert.equal(
		resolveClientIp(new Headers({ 'x-forwarded-for': '1.1.1.1, 203.0.113.9' }), socket, false),
		'10.0.0.2'
	);
	assert.equal(
		resolveClientIp(new Headers({ 'x-forwarded-for': 'evil' }), socket, false),
		'10.0.0.2'
	);
	// IPv4-mapped proxy address (dual-stack socket) counts as a proxy network too.
	assert.equal(
		resolveClientIp(new Headers({ 'x-forwarded-for': '203.0.113.9' }), () => '::ffff:172.18.0.3', false),
		'203.0.113.9'
	);
	// Direct `docker run`, no proxy: the socket address.
	assert.equal(resolveClientIp(new Headers(), socket, false), '10.0.0.2');
	assert.equal(
		resolveClientIp(new Headers(), () => 'not-an-ip', false),
		null
	);
});

test('resolveClientIp: without ADDRESS_HEADER, X-Forwarded-For from a public address is ignored', () => {
	// Node reachable directly from the internet: a client can't pick its own IP.
	for (const socket of ['198.51.100.7', '2001:db8::7']) {
		assert.equal(
			resolveClientIp(new Headers({ 'x-forwarded-for': '203.0.113.9' }), () => socket, false),
			socket
		);
	}
});

test('isProxyNetworkAddress: loopback, private, link-local and unique-local only', () => {
	for (const ip of ['127.0.0.1', '10.0.0.2', '172.16.0.1', '172.31.255.254', '192.168.1.20', '169.254.1.1', '100.64.0.1', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.1.5']) {
		assert.equal(isProxyNetworkAddress(ip), true, ip);
	}
	for (const ip of ['198.51.100.7', '172.32.0.1', '8.8.8.8', '2001:db8::7', '::ffff:8.8.8.8', 'not-an-ip', '']) {
		assert.equal(isProxyNetworkAddress(ip), false, ip);
	}
});

test('withClientIp: replaces a client-sent header and keeps method, body and target URL', async () => {
	const original = new Request(`${ORIGIN}/api/auth/oauth2/callback/oidc?code=x`, {
		method: 'POST',
		headers: {
			[CLIENT_IP_HEADER]: '6.6.6.6',
			'content-type': 'application/json'
		},
		body: JSON.stringify({ a: 1 })
	});
	const forwarded = withClientIp(
		original,
		'198.51.100.7',
		`${ORIGIN}/api/auth/callback/oidc?code=x`
	);
	assert.equal(forwarded.headers.get(CLIENT_IP_HEADER), '198.51.100.7');
	assert.equal(forwarded.url, `${ORIGIN}/api/auth/callback/oidc?code=x`);
	assert.equal(forwarded.method, 'POST');
	assert.deepEqual(await forwarded.json(), { a: 1 });

	const stripped = withClientIp(
		new Request(ORIGIN, { headers: { [CLIENT_IP_HEADER]: '6.6.6.6' } }),
		null
	);
	assert.equal(stripped.headers.get(CLIENT_IP_HEADER), null);
});

function createAuth() {
	const db = new Database(':memory:');
	db.exec(schema);
	runMigrations(db);
	return betterAuth({
		baseURL: ORIGIN,
		secret: 'test-secret-test-secret-test-secret-123',
		database: db,
		emailAndPassword: { enabled: true, disableSignUp: true },
		// Same IP header as src/lib/auth.ts; rate limit forced on (it's on in production).
		advanced: { ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] } },
		rateLimit: { enabled: true },
		logger: { disabled: true }
	});
}

async function signIn(
	auth: ReturnType<typeof createAuth>,
	ip: string | null,
	clientSent?: string
): Promise<number> {
	const request = new Request(`${ORIGIN}/api/auth/sign-in/email`, {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
			origin: ORIGIN,
			...(clientSent ? { [CLIENT_IP_HEADER]: clientSent } : {})
		},
		body: JSON.stringify({
			email: 'nobody@example.com',
			password: 'wrong-password'
		})
	});
	const res = await auth.handler(withClientIp(request, ip));
	return res.status;
}

test('login rate limit counts per client IP', async () => {
	const auth = createAuth();
	const a = [];
	for (let i = 0; i < 4; i++) a.push(await signIn(auth, '198.51.100.1'));
	assert.notEqual(a[0], 429);
	assert.equal(a[3], 429, `4th attempt from the same IP is limited (got ${a.join(',')})`);

	// Another visitor is not affected by the first one's attempts.
	assert.notEqual(await signIn(auth, '198.51.100.2'), 429);
});

test('a client-sent client-IP header cannot dodge or share the limit', async () => {
	const auth = createAuth();
	// Same real IP, a different forged header each time: still one bucket.
	const statuses = [];
	for (let i = 0; i < 4; i++)
		statuses.push(await signIn(auth, '198.51.100.1', `203.0.113.${i + 1}`));
	assert.equal(statuses[3], 429, `forged header ignored (got ${statuses.join(',')})`);

	// Forging the limited visitor's IP doesn't move another visitor into their bucket.
	assert.notEqual(await signIn(auth, '198.51.100.3', '198.51.100.1'), 429);
});
