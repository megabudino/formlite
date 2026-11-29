import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseChangelog, renderInline } from '../src/lib/changelog.ts';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');

test('CHANGELOG.md parses into dated releases, newest first', () => {
	const releases = parseChangelog(changelog);
	assert.ok(releases.length > 0);
	for (const r of releases) {
		assert.match(r.version, /^\d+\.\d+\.\d+$/);
		assert.match(r.date ?? '', /^\d{4}-\d{2}-\d{2}$/, `v${r.version} needs a date`);
		assert.ok(r.sections.some((s) => s.items.length > 0), `v${r.version} has no entries`);
	}
	const dates = releases.map((r) => r.date);
	assert.deepEqual(dates, [...dates].sort().reverse());
});

test('package.json version matches the latest changelog release', () => {
	assert.equal(parseChangelog(changelog)[0].version, pkg.version);
});

test('Unreleased is not published and the intro is ignored', () => {
	const releases = parseChangelog(`# Changelog

Intro text.

## [Unreleased]

### Added

- Work in progress

## [1.1.0] - 2026-12-01

Summary line.

### Added

- Workspace invites

[1.1.0]: https://example.com
`);
	assert.equal(releases.length, 1);
	assert.equal(releases[0].version, '1.1.0');
	assert.equal(releases[0].summary, 'Summary line.');
	assert.deepEqual(releases[0].sections, [{ title: 'Added', items: ['Workspace invites'] }]);
});

test('inline markdown is rendered and HTML is escaped', () => {
	assert.equal(
		renderInline('Set `ADDRESS_HEADER` <b>now</b>, **really** [docs](https://formlite.org)'),
		'Set <code>ADDRESS_HEADER</code> &lt;b&gt;now&lt;/b&gt;, <strong>really</strong> <a href="https://formlite.org" target="_blank" rel="noopener">docs</a>'
	);
});
