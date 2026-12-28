import { BlockList, isIP } from 'node:net';

// Private header Formlite uses to hand the client IP to better-auth (see
// advanced.ipAddress.ipAddressHeaders in auth.ts). hooks.server.ts always overwrites it,
// so a copy sent by the client is never trusted.
export const CLIENT_IP_HEADER = 'x-formlite-client-ip';

// Addresses a reverse proxy talks to the app from: loopback, private (RFC 1918, Docker and
// Dokploy networks), link-local, IPv6 unique-local, and their IPv4-mapped IPv6 forms.
const PROXY_NETWORKS = new BlockList();
for (const [net, prefix] of [
	['127.0.0.0', 8],
	['10.0.0.0', 8],
	['172.16.0.0', 12],
	['192.168.0.0', 16],
	['169.254.0.0', 16],
	['100.64.0.0', 10]
] as const) {
	PROXY_NETWORKS.addSubnet(net, prefix, 'ipv4');
}
for (const [net, prefix] of [
	['::1', 128],
	['fc00::', 7],
	['fe80::', 10]
] as const) {
	PROXY_NETWORKS.addSubnet(net, prefix, 'ipv6');
}

export function isProxyNetworkAddress(address: string): boolean {
	const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
	if (mapped) return PROXY_NETWORKS.check(mapped[1], 'ipv4');
	const family = isIP(address);
	if (!family) return false;
	return PROXY_NETWORKS.check(address, family === 4 ? 'ipv4' : 'ipv6');
}

// Client IP for better-auth's rate limit and session records.
// - ADDRESS_HEADER set (the recommended production setup): the address adapter-node
//   resolved from it (honours XFF_DEPTH), the same one the submission rate limit uses.
// - Otherwise the socket address. X-Forwarded-For is trusted only when the request comes
//   from a proxy network address (loopback, private, link-local): that's a reverse proxy
//   in front of the app (Traefik on Dokploy), and only a single-entry header, as a plain
//   reverse proxy sends it. A client reaching the app directly from the internet can't
//   pick its own IP with a forged header.
// better-auth 1.7 puts every request without an IP into one shared bucket per path, so
// returning an address here keeps one visitor from rate limiting everyone else's login.
export function resolveClientIp(
	headers: Headers,
	getClientAddress: () => string,
	addressHeaderSet: boolean
): string | null {
	let address: string | null;
	try {
		const resolved = getClientAddress();
		address = resolved && isIP(resolved) ? resolved : null;
	} catch {
		// adapter-node throws when ADDRESS_HEADER is set but missing from the request.
		address = null;
	}
	if (addressHeaderSet || !address || !isProxyNetworkAddress(address)) return address;

	const forwarded = (headers.get('x-forwarded-for') ?? '')
		.split(',')
		.map((ip) => ip.trim())
		.filter(Boolean);
	if (forwarded.length === 1 && isIP(forwarded[0])) return forwarded[0];
	return address;
}

// Copy of the request carrying the resolved client IP in CLIENT_IP_HEADER (and never the
// client's own value), optionally at a different URL.
export function withClientIp(
	request: Request,
	ip: string | null,
	url: string = request.url
): Request {
	const headers = new Headers(request.headers);
	headers.delete(CLIENT_IP_HEADER);
	if (ip) headers.set(CLIENT_IP_HEADER, ip);
	const hasBody = request.method !== 'GET' && request.method !== 'HEAD' && request.body !== null;
	return new Request(url, {
		method: request.method,
		headers,
		body: hasBody ? request.body : undefined,
		redirect: request.redirect,
		signal: request.signal,
		...(hasBody ? { duplex: 'half' } : {})
	} as RequestInit);
}
