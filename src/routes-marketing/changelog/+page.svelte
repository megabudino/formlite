<script module lang="ts">
	import changelogMarkdown from '../../../CHANGELOG.md?raw';
	import { parseChangelog } from '$lib/changelog';
	import type { PageMetadata } from '$lib/site';

	const releases = parseChangelog(changelogMarkdown);

	export const metadata: PageMetadata = {
		title: 'Changelog · Formlite',
		description:
			'Every Formlite release: new features, fixes and security updates for the self hosted form backend.',
		// The page changes when a release is added.
		updated: releases[0]?.date ?? '2026-11-29'
	};
</script>

<script lang="ts">
	import { Seo, SectionHead } from '$lib/landing';
	import { site, absoluteUrl } from '$lib/site';

	const webPageSchema = {
		'@context': 'https://schema.org',
		'@type': 'WebPage',
		name: metadata.title,
		description: metadata.description,
		url: absoluteUrl('/changelog'),
		inLanguage: site.language,
		dateModified: metadata.updated,
		isPartOf: { '@type': 'WebSite', name: site.name, url: site.url }
	};

	const dateFormat = new Intl.DateTimeFormat(site.language, {
		year: 'numeric',
		month: 'long',
		day: 'numeric',
		timeZone: 'UTC'
	});

	function formatDate(isoDate: string): string {
		return dateFormat.format(new Date(`${isoDate}T00:00:00Z`));
	}
</script>

<Seo {metadata} jsonLd={[webPageSchema]} />

<main class="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
	<SectionHead
		level="h1"
		eyebrow="Changelog"
		title="What's new in Formlite"
		subhead="New features, fixes and security updates, release by release. Upgrading is a matter of pulling the new image unless a release says otherwise."
	/>

	<ol class="mt-14" role="list">
		{#each releases as release (release.version)}
			<li class="grid gap-4 border-t border-line py-10 sm:grid-cols-[180px_1fr] sm:gap-8">
				<div>
					<h2 id="v{release.version}" class="fl-h2">
						<a href="#v{release.version}" class="hover:text-accent-text">v{release.version}</a>
					</h2>
					{#if release.date}
						<p class="fl-overline mt-1 text-fg-subtle">
							<time datetime={release.date}>{formatDate(release.date)}</time>
						</p>
					{/if}
				</div>

				<div class="min-w-0">
					{#if release.summary}
						<p class="changelog-text text-fg">{@html release.summary}</p>
					{/if}
					{#each release.sections as section, s (section.title)}
						<section class={s === 0 && !release.summary ? '' : 'mt-6'}>
							<h3 class="fl-overline">{section.title}</h3>
							<ul class="mt-3 space-y-2" role="list">
								{#each section.items as item, i (i)}
									<li class="changelog-text flex gap-3 text-fg-muted">
										<span class="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true"
										></span>
										<span>{@html item}</span>
									</li>
								{/each}
							</ul>
						</section>
					{/each}
				</div>
			</li>
		{/each}
	</ol>

	<p class="mt-4 border-t border-line pt-8 text-sm text-fg-muted">
		Source and release notes on
		<a
			href="{site.repoUrl}/releases"
			target="_blank"
			rel="noopener"
			class="font-semibold text-accent-text underline decoration-2 underline-offset-4 hover:text-fg"
			>GitHub Releases</a
		>.
	</p>
</main>

<style>
	.changelog-text {
		line-height: 1.65;
	}
	.changelog-text :global(code) {
		font-family: var(--font-mono);
		font-size: 0.875em;
		padding: 0.1em 0.35em;
		border-radius: var(--radius-xs);
		background: var(--color-surface-2);
	}
	.changelog-text :global(strong) {
		color: var(--color-fg);
	}
	.changelog-text :global(a) {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
</style>
