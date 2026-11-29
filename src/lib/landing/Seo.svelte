<script lang="ts">
	import { page } from '$app/state';
	import { site, absoluteUrl, type PageMetadata } from '$lib/site';

	type Props = {
		metadata: PageMetadata;
		/** One JSON-LD object per entity, built from the page data. */
		jsonLd?: Record<string, unknown>[];
	};

	let { metadata, jsonLd = [] }: Props = $props();

	const canonical = $derived(absoluteUrl(page.url.pathname));
	const ogImage = absoluteUrl(site.ogImage.path);

	function serializeJsonLd(data: Record<string, unknown>): string {
		return JSON.stringify(data).replace(/</g, '\\u003c');
	}

	const jsonLdMarkup = $derived(
		jsonLd
			.map((data) => `<script type="application/ld+json">${serializeJsonLd(data)}<\/script>`)
			.join('')
	);
</script>

<svelte:head>
	<title>{metadata.title}</title>
	<meta name="description" content={metadata.description} />
	<meta
		name="robots"
		content={metadata.noindex
			? 'noindex, follow'
			: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'}
	/>
	<meta name="author" content={site.author.name} />
	<link rel="canonical" href={canonical} />
	<link rel="sitemap" type="application/xml" href={absoluteUrl('/sitemap.xml')} />

	<meta property="og:type" content="website" />
	<meta property="og:locale" content={site.locale} />
	<meta property="og:site_name" content={site.name} />
	<meta property="og:title" content={metadata.title} />
	<meta property="og:description" content={metadata.description} />
	<meta property="og:url" content={canonical} />
	<meta property="og:image" content={ogImage} />
	<meta property="og:image:type" content="image/png" />
	<meta property="og:image:width" content={String(site.ogImage.width)} />
	<meta property="og:image:height" content={String(site.ogImage.height)} />
	<meta property="og:image:alt" content={site.ogImage.alt} />

	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={metadata.title} />
	<meta name="twitter:description" content={metadata.description} />
	<meta name="twitter:image" content={ogImage} />
	<meta name="twitter:image:alt" content={site.ogImage.alt} />

	{@html jsonLdMarkup}
</svelte:head>
