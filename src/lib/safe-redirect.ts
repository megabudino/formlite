// Where to go after logging in, from the login page's ?redirect=: only paths on this
// site, never another origin. Browsers strip tabs and newlines from URLs, so
// "/\t/evil.com" would turn into "//evil.com": anything with control characters or
// backslashes is rejected, and what's left must resolve to the same origin.
export function safeRedirectPath(target: string | null | undefined): string {
	if (!target || !target.startsWith('/')) return '/';
	if (/[\u0000-\u001f\u007f\\]/.test(target)) return '/';
	const base = 'http://formlite.invalid';
	let url: URL;
	try {
		url = new URL(target, base);
	} catch {
		return '/';
	}
	if (url.origin !== base) return '/';
	return `${url.pathname}${url.search}${url.hash}`;
}
