import changelogMarkdown from '../../../CHANGELOG.md?raw';
import { parseChangelog } from '$lib/changelog';

export function load() {
	return { releases: parseChangelog(changelogMarkdown) };
}
