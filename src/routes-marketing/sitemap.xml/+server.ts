import { absoluteUrl, type PageMetadata } from '$lib/site';

export const prerender = true;

// Every page file of the marketing site, read for its exported `metadata`.
// Adding a page adds it here; `noindex: true` keeps it out.
const pages = import.meta.glob<{ metadata?: PageMetadata }>('../**/+page.{svelte,svx}', {
	eager: true
});

/** '../changelog/+page.svelte' → '/changelog'; route groups like '(legal)' don't appear in URLs. */
function routePath(file: string): string {
	const segments = file
		.replace(/^\.\.\//, '')
		.split('/')
		.slice(0, -1)
		.filter((segment) => !/^\(.+\)$/.test(segment));
	return '/' + segments.join('/');
}

function escapeXml(text: string): string {
	return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function GET() {
	const entries = Object.entries(pages)
		.map(([file, module]) => {
			if (!module.metadata) {
				throw new Error(`${file} must export \`metadata\` (title, description, updated).`);
			}
			return { path: routePath(file), metadata: module.metadata };
		})
		.filter(({ metadata }) => !metadata.noindex)
		.sort((a, b) => a.path.localeCompare(b.path));

	const urls = entries
		.map(
			({ path, metadata }) =>
				`  <url>\n    <loc>${escapeXml(absoluteUrl(path))}</loc>\n    <lastmod>${metadata.updated}</lastmod>\n  </url>`
		)
		.join('\n');

	const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;

	return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
}
