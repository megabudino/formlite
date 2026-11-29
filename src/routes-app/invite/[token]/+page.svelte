<script lang="ts">
	import type { ActionData, PageData } from './$types';
	import { enhance } from '$app/forms';
	import { AuthShell, Icon } from '$lib/ui';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let loading = $state(false);
	let loggingOut = $state(false);
	const fieldErrors = $derived<Record<string, string>>(
		(form && 'fieldErrors' in form ? form.fieldErrors : null) ?? {}
	);
	const error = $derived(form && 'error' in form ? form.error : null);

	// Logs out and reopens this invite, so the right person can sign in or create an account.
	async function logOut() {
		loggingOut = true;
		const response = await fetch('/auth/logout', { method: 'POST' });
		const { redirectTo } = (await response.json().catch(() => ({}))) as { redirectTo?: string };
		location.href = redirectTo && redirectTo !== '/auth/login' ? redirectTo : location.href;
	}

	const submit = () => {
		loading = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			loading = false;
		};
	};
</script>

<svelte:head>
	<title>Workspace invite — Formlite</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if data.status === 'invalid'}
	<AuthShell title="This invite doesn't work">
		<p class="fl-muted mt-1.5">
			The link may have been used already, or replaced by a newer invite. Ask the person who invited you
			to send it again.
		</p>
		<a href="/auth/login" class="fl-btn fl-btn--secondary fl-btn--block mt-8">Go to login</a>
	</AuthShell>
{:else if data.status === 'expired'}
	<AuthShell title="This invite has expired">
		<p class="fl-muted mt-1.5">
			Invites to {data.workspaceName} work for 7 days. Ask the person who invited you to send a new one.
		</p>
		<a href="/auth/login" class="fl-btn fl-btn--secondary fl-btn--block mt-8">Go to login</a>
	</AuthShell>
{:else}
	<AuthShell kicker="Workspace invite" title="Join {data.workspaceName}">
		<p class="fl-muted mt-1.5">
			{data.invitedBy ? `${data.invitedBy} invited` : "You've been invited:"}
			<strong class="text-fg">{data.email}</strong> as <strong class="text-fg">{data.role.label}</strong>.
			{data.role.description}
		</p>

		<div class="mt-8 grid gap-5">
			{#if error}
				<div class="fl-alert fl-alert--error" role="alert">
					<Icon name="alert" size={20} class="fl-alert__icon" />
					<div>{error}</div>
				</div>
			{/if}

			{#if data.emailMatches}
				<form method="POST" action="?/accept" use:enhance={submit}>
					<button type="submit" class="fl-btn fl-btn--primary fl-btn--block" disabled={loading}>
						{loading ? 'Joining…' : `Join ${data.workspaceName}`}
						<Icon name="arrow-right" />
					</button>
				</form>
			{:else if data.signedInAs}
				<div class="fl-alert fl-alert--warning" role="status">
					<Icon name="alert" size={20} class="fl-alert__icon" />
					<div>
						You're logged in as <strong>{data.signedInAs}</strong>. This invite is for
						<strong>{data.email}</strong>: log out to accept it with that account.
					</div>
				</div>
				<button type="button" class="fl-btn fl-btn--secondary fl-btn--block" disabled={loggingOut} onclick={logOut}>
					<Icon name="log-out" />
					{loggingOut ? 'Logging out…' : 'Log out'}
				</button>
			{:else if data.hasAccount}
				<p class="m-0">There's already a Formlite account for {data.email}. Log in to accept the invite.</p>
				<a href={data.loginUrl} class="fl-btn fl-btn--primary fl-btn--block">
					Log in
					<Icon name="arrow-right" />
				</a>
			{:else}
				<!-- One form, two ways in: the button pressed sets `method`. -->
				<form method="POST" action="?/createAccount" use:enhance={submit} class="grid gap-5">
					<div class="fl-field">
						<label for="email" class="fl-label">Email</label>
						<input id="email" type="email" value={data.email} readonly class="fl-input" />
					</div>
					{@render field('name', 'Name', 'text', 'Your name', 'name', fieldErrors.name)}
					{#if data.passwordLogin}
						{@render field('password', 'Password', 'password', 'At least 8 characters', 'new-password', fieldErrors.password)}
						{@render field('confirmPassword', 'Confirm password', 'password', 'Type it again', 'new-password', fieldErrors.confirmPassword)}
						<button type="submit" name="method" value="password" class="fl-btn fl-btn--primary fl-btn--block" disabled={loading}>
							{loading ? 'Creating account…' : 'Create account and join'}
							<Icon name="arrow-right" />
						</button>
					{/if}
					{#if data.ssoLabel}
						<!-- formnovalidate: the password fields don't apply to single sign-on. -->
						<button
							type="submit"
							name="method"
							value="sso"
							formnovalidate
							class="fl-btn {data.passwordLogin ? 'fl-btn--secondary' : 'fl-btn--primary'} fl-btn--block"
							disabled={loading}
						>
							<Icon name="key" />
							Join with {data.ssoLabel}
						</button>
						<span class="fl-help">With {data.ssoLabel} you log in using {data.email}, without a Formlite password.</span>
					{/if}
				</form>
			{/if}
		</div>
	</AuthShell>
{/if}

{#snippet field(
	id: string,
	label: string,
	type: string,
	placeholder: string,
	autocomplete: 'name' | 'new-password',
	err: string | undefined
)}
	<div class="fl-field">
		<label for={id} class="fl-label">{label}</label>
		<input
			{id}
			name={id}
			{type}
			{placeholder}
			{autocomplete}
			required
			value={id === 'name' && form && 'name' in form ? (form.name ?? '') : ''}
			class="fl-input"
			class:fl-input--error={!!err}
		/>
		{#if err}
			<span class="fl-error"><Icon name="alert" size={14} />{err}</span>
		{/if}
	</div>
{/snippet}
