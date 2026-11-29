// Parses CHANGELOG.md (Keep a Changelog format) so the marketing site can render it.
// The file in the repo root is the single source of truth.

export type ChangelogSection = {
	title: string;
	/** Items as HTML: escaped text with inline `code`, **bold** and [links](url). */
	items: string[];
};

export type ChangelogRelease = {
	version: string;
	date: string | null;
	/** Paragraph text between the heading and the first section, as HTML. */
	summary: string | null;
	sections: ChangelogSection[];
};

const RELEASE_RE = /^## \[([^\]]+)\](?:\s+-\s+(\d{4}-\d{2}-\d{2}))?\s*$/;
const SECTION_RE = /^### (.+?)\s*$/;
const ITEM_RE = /^[-*] (.+)$/;
const LINK_REF_RE = /^\[[^\]]+\]:\s/;

function escapeHtml(text: string): string {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

export function renderInline(text: string): string {
	return escapeHtml(text)
		.replace(/`([^`]+)`/g, '<code>$1</code>')
		.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
		.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
}

export function parseChangelog(markdown: string): ChangelogRelease[] {
	const releases: ChangelogRelease[] = [];
	let release: ChangelogRelease | null = null;
	let section: ChangelogSection | null = null;
	let summary: string[] = [];

	const flushSummary = () => {
		if (release && summary.length > 0) {
			release.summary = renderInline(summary.join(' '));
		}
		summary = [];
	};

	for (const rawLine of markdown.split(/\r?\n/)) {
		const line = rawLine.trim();

		const releaseMatch = RELEASE_RE.exec(line);
		if (releaseMatch) {
			flushSummary();
			release = { version: releaseMatch[1], date: releaseMatch[2] ?? null, summary: null, sections: [] };
			section = null;
			releases.push(release);
			continue;
		}
		// Anything before the first release (title, intro) is not part of a release.
		if (!release || line === '' || LINK_REF_RE.test(line)) continue;

		const sectionMatch = SECTION_RE.exec(line);
		if (sectionMatch) {
			flushSummary();
			section = { title: sectionMatch[1], items: [] };
			release.sections.push(section);
			continue;
		}

		const itemMatch = ITEM_RE.exec(line);
		if (itemMatch && section) {
			section.items.push(renderInline(itemMatch[1]));
		} else if (itemMatch && section === null) {
			// A list without a section heading: keep it under a generic one.
			section = { title: 'Changes', items: [renderInline(itemMatch[1])] };
			release.sections.push(section);
		} else if (section === null) {
			summary.push(line);
		}
	}
	flushSummary();

	// "Unreleased" collects work in progress: only tagged versions are published.
	return releases.filter((r) => r.version.toLowerCase() !== 'unreleased');
}
