// Facts about the marketing site, defined once and reused by the layout, the SEO tags and the sitemap.

export const site = {
	name: 'Formlite',
	url: 'https://www.formlite.org',
	tagline: 'Formlite. The form backend you actually own.',
	language: 'en',
	locale: 'en_US',
	repoUrl: 'https://github.com/megabudino/formlite',
	ogImage: { path: '/og-image.png', width: 1200, height: 630, alt: 'Formlite marketing preview' },
	author: { name: 'Davide Ruggeri', url: 'https://www.zeromega.it/en' },
	publisher: { name: 'Zeromega', url: 'https://www.zeromega.it/en' }
} as const;

/** Page data every marketing page exports as `metadata` from its module script. */
export type PageMetadata = {
	title: string;
	description: string;
	/** Last meaningful content change (YYYY-MM-DD), used as the sitemap's lastmod. */
	updated: string;
	/** Keep the page out of search engines and the sitemap. */
	noindex?: boolean;
};

export function absoluteUrl(path: string): string {
	const href = new URL(path, site.url).href;
	// The home keeps its slash (https://www.formlite.org/); other pages have none, like SvelteKit's URLs.
	return path === '/' ? href : href.replace(/\/$/, '');
}
