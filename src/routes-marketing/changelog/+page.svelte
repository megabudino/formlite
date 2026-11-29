<script lang="ts">
	import { LandingHeader, Footer } from '$lib/landing';

	let { data } = $props();

	const siteUrl = 'https://www.formlite.org';
	const pageUrl = `${siteUrl}/changelog`;
	const repoUrl = 'https://github.com/megabudino/formlite';
	const zeromegaUrl = 'https://www.zeromega.it/en';
	const currentYear = new Date().getFullYear();
	const pageTitle = 'Changelog · Formlite';
	const pageDescription =
		'Every Formlite release: new features, fixes and security updates for the self hosted form backend.';

	const dateFormat = new Intl.DateTimeFormat('en', {
		year: 'numeric',
		month: 'long',
		day: 'numeric',
		timeZone: 'UTC'
	});

	function formatDate(isoDate: string): string {
		return dateFormat.format(new Date(`${isoDate}T00:00:00Z`));
	}
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={pageDescription} />
	<link rel="canonical" href={pageUrl} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Formlite" />
	<meta property="og:title" content={pageTitle} />
	<meta property="og:description" content={pageDescription} />
	<meta property="og:url" content={pageUrl} />
	<meta property="og:image" content={`${siteUrl}/og-image.png`} />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="min-h-screen overflow-x-clip bg-bg text-fg">
	<LandingHeader
		brand="Formlite"
		links={[{ label: 'Changelog', href: '/changelog' }]}
		cta={{ label: 'View on GitHub', href: repoUrl, external: true }}
	/>

	<main class="mx-auto max-w-[820px] px-4 py-16 sm:px-6 sm:py-24">
		<header>
			<p class="fl-overline inline-flex items-center gap-2">
				<span class="h-2 w-2 rounded-full bg-accent" aria-hidden="true"></span>
				Changelog
			</p>
			<h1
				class="mt-4 font-display text-[clamp(2rem,5vw,3.25rem)] leading-[1.04] font-bold tracking-[-0.03em]"
			>
				What's new in Formlite
			</h1>
			<p class="mt-5 text-lg leading-relaxed text-fg-muted">
				New features, fixes and security updates, release by release. Upgrading is a matter of
				pulling the new image unless a release says otherwise.
			</p>
		</header>

		<ol class="mt-14 space-y-0" role="list">
			{#each data.releases as release (release.version)}
				<li class="release grid gap-4 border-t border-line py-10 sm:grid-cols-[180px_1fr] sm:gap-8">
					<div>
						<h2 id="v{release.version}" class="font-display text-2xl font-bold tracking-[-0.02em]">
							<a href="#v{release.version}" class="hover:text-accent-text">v{release.version}</a>
						</h2>
						{#if release.date}
							<p class="mt-1 font-mono text-xs tracking-[0.08em] text-fg-subtle uppercase">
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
				href="{repoUrl}/releases"
				target="_blank"
				rel="noopener"
				class="font-semibold text-accent-text underline decoration-2 underline-offset-4 hover:text-fg"
				>GitHub Releases</a
			>.
		</p>
	</main>

	<Footer
		tagline="Formlite. The form backend you actually own."
		byline={{
			text: 'Crafted by Davide Ruggeri at',
			linkLabel: 'Zeromega',
			linkHref: zeromegaUrl
		}}
		links={[
			{ label: 'Changelog', href: '/changelog', icon: 'book' },
			{ label: 'GitHub', href: repoUrl, external: true, icon: 'github' },
			{ label: 'Zeromega', href: zeromegaUrl, external: true, icon: 'globe' }
		]}
		legal={`© ${currentYear} Davide Ruggeri · Zeromega. The studio specialised in websites.`}
	/>
</div>

<style>
	.changelog-text {
		line-height: 1.65;
	}
	.changelog-text :global(code) {
		font-family: var(--font-mono);
		font-size: 0.875em;
		padding: 0.1em 0.35em;
		border-radius: 0.3em;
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
