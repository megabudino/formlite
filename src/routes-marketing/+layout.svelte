<script lang="ts">
	import '../app.css';
	import favicon from '$lib/assets/favicon.svg';
	import { LandingHeader, Footer } from '$lib/landing';
	import { site } from '$lib/site';

	let { children } = $props();

	const currentYear = new Date().getFullYear();
</script>

<!-- The marketing site is always dark. Set in <head> so the page never flashes light first. -->
<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="theme-color" content="#06120d" />
	{@html '<script>document.documentElement.setAttribute("data-theme","dark")</script>'}
</svelte:head>

<div class="min-h-screen overflow-x-clip bg-bg text-fg">
	<LandingHeader
		brand={site.name}
		links={[{ label: 'Changelog', href: '/changelog' }]}
		cta={{ label: 'View on GitHub', href: site.repoUrl, external: true }}
	/>

	{@render children()}

	<Footer
		tagline={site.tagline}
		byline={{
			text: `Crafted by ${site.author.name} at`,
			linkLabel: site.publisher.name,
			linkHref: site.publisher.url
		}}
		links={[
			{ label: 'Changelog', href: '/changelog', icon: 'book' },
			{ label: 'GitHub', href: site.repoUrl, external: true, icon: 'github' },
			{ label: site.publisher.name, href: site.publisher.url, external: true, icon: 'globe' }
		]}
		legal={`© ${currentYear} ${site.author.name} · ${site.publisher.name}. The studio specialised in websites.`}
	/>
</div>
