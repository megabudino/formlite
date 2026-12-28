import test from 'node:test';
import assert from 'node:assert/strict';
import { safeRedirectPath } from '../src/lib/safe-redirect.ts';

test('safeRedirectPath keeps paths on this site', () => {
	assert.equal(safeRedirectPath('/'), '/');
	assert.equal(safeRedirectPath('/workspaces/abc/members'), '/workspaces/abc/members');
	assert.equal(safeRedirectPath('/forms/1?tab=settings#webhooks'), '/forms/1?tab=settings#webhooks');
	// Encoded characters stay encoded and on this site.
	assert.equal(safeRedirectPath('/%09/evil.com'), '/%09/evil.com');
	assert.equal(safeRedirectPath('/%2F%2Fevil.com'), '/%2F%2Fevil.com');
});

test('safeRedirectPath sends everything else to /', () => {
	for (const target of [
		null,
		undefined,
		'',
		'evil.com',
		'//evil.com',
		'/\\evil.com',
		'\\\\evil.com',
		'https://evil.com',
		'javascript:alert(1)',
		// Browsers strip tabs and newlines: these would become //evil.com.
		'/\t/evil.com',
		'/\n/evil.com',
		'/\r/evil.com',
		'/\u0000/x'
	]) {
		assert.equal(safeRedirectPath(target), '/', JSON.stringify(target));
	}
});
