import { isIP } from 'node:net';

// Private header Formlite uses to hand the client IP to better-auth (see
// advanced.ipAddress.ipAddressHeaders in auth.ts). hooks.server.ts always overwrites it,
// so a copy sent by the client is never trusted.
export const CLIENT_IP_HEADER = 'x-formlite-client-ip';

// Client IP for better-auth's rate limit and session records.
// - ADDRESS_HEADER set: the address adapter-node resolved from it (honours XFF_DEPTH),
//   the same one the submission rate limit uses.
// - Otherwise: a single-entry X-Forwarded-For, as a plain reverse proxy (Traefik, Dokploy)
//   sends it, which is what better-auth reads by default; failing that, the socket address.
// better-auth 1.7 puts every request without an IP into one shared bucket per path, so
// returning an address here keeps one visitor from rate limiting everyone else's login.
export function resolveClientIp(
	headers: Headers,
	getClientAddress: () => string,
	addressHeaderSet: boolean
): string | null {
	if (!addressHeaderSet) {
		const forwarded = (headers.get('x-forwarded-for') ?? '')
			.split(',')
			.map((ip) => ip.trim())
			.filter(Boolean);
		if (forwarded.length === 1 && isIP(forwarded[0])) return forwarded[0];
	}
	try {
		const address = getClientAddress();
		return address && isIP(address) ? address : null;
	} catch {
		// adapter-node throws when ADDRESS_HEADER is set but missing from the request.
		return null;
	}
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
