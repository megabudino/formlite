<script lang="ts">
	import type { ActionData, PageData } from './$types';
	import { enhance } from '$app/forms';
	import { Icon } from '$lib/ui';
	import WorkspaceShell from '$lib/ui/WorkspaceShell.svelte';
	import { initials } from '$lib/initials';
	import { parseUtc } from '$lib/stats';
	import { ASSIGNABLE_ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS, ROLES } from '$lib/roles';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let email = $state('');
	let role = $state<string>('member');
	let sending = $state(false);
	let copied = $state(false);

	const invited = $derived(form && 'invited' in form ? form.invited : null);
	const memberError = $derived(form && 'memberError' in form ? form.memberError : null);
	const inviteError = $derived(form && 'inviteError' in form ? form.inviteError : null);

	function formatDate(value: string) {
		return parseUtc(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
	}

	async function copyLink(url: string) {
		try {
			await navigator.clipboard.writeText(url);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch (err) {
			console.error('Failed to copy:', err);
		}
	}
</script>

<svelte:head>
	<title>Members · {data.workspace.name} — Formlite</title>
</svelte:head>

<WorkspaceShell workspace={data.workspace} forms={data.forms} active="members">
	<div class="grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-6">
		<div>
			<h1 class="fl-h1">Members</h1>
			<p class="fl-muted m-0 mt-2">
				{data.canManage
					? `Invite people to ${data.workspace.name} and choose what they can do.`
					: `People who can open ${data.workspace.name}.`}
			</p>
		</div>

		{#if memberError}
			<div class="fl-alert fl-alert--error" role="alert">
				<Icon name="alert" size={20} class="fl-alert__icon" />
				<div>{memberError}</div>
			</div>
		{/if}

		{#if data.canManage}
			<section class="fl-card grid gap-5" aria-labelledby="invite-title">
				<h2 class="fl-h2" id="invite-title">Invite someone</h2>
				<form
					method="POST"
					action="?/invite"
					class="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end"
					use:enhance={() => {
						sending = true;
						return async ({ result, update }) => {
							sending = false;
							await update({ reset: false });
							if (result.type === 'success') email = '';
						};
					}}
				>
					<div class="fl-field">
						<label class="fl-label" for="invite-email">Email</label>
						<input
							id="invite-email"
							name="email"
							type="email"
							required
							autocomplete="off"
							placeholder="name@example.com"
							bind:value={email}
							class="fl-input"
							class:fl-input--error={!!inviteError}
						/>
					</div>
					<div class="fl-field">
						<label class="fl-label" for="invite-role">Role</label>
						<select id="invite-role" name="role" bind:value={role} class="fl-input">
							{#each ASSIGNABLE_ROLES as r (r)}
								<option value={r}>{ROLE_LABELS[r]}</option>
							{/each}
						</select>
					</div>
					<button type="submit" class="fl-btn fl-btn--primary" disabled={sending || !email.trim()}>
						<Icon name="send" />
						{sending ? 'Sending…' : 'Send invite'}
					</button>
				</form>
				<p class="fl-help m-0">{ROLE_DESCRIPTIONS[role as keyof typeof ROLE_DESCRIPTIONS]}</p>
				{#if inviteError}
					<span class="fl-error"><Icon name="alert" size={14} />{inviteError}</span>
				{/if}

				{#if invited}
					<div class="fl-alert {invited.emailSent ? 'fl-alert--success' : 'fl-alert--warning'}" role="status">
						<Icon name={invited.emailSent ? 'check-circle' : 'alert'} size={20} class="fl-alert__icon" />
						<div class="grid min-w-0 flex-1 gap-3">
							<div>
								{#if invited.emailSent}
									<strong>Invite sent to {invited.inviteEmail}.</strong> You can also share the link yourself.
								{:else}
									<strong>The email to {invited.inviteEmail} wasn't sent.</strong> Share this link with them
									instead.
								{/if}
								It works for 7 days, once.
							</div>
							<div class="flex min-w-0 gap-2">
								<input class="fl-input fl-input--mono min-w-0 flex-1" readonly value={invited.inviteUrl} aria-label="Invite link" />
								<button type="button" class="fl-btn fl-btn--secondary flex-none" onclick={() => copyLink(invited.inviteUrl)}>
									<Icon name={copied ? 'check' : 'copy'} size={16} />
									{copied ? 'Copied' : 'Copy'}
								</button>
							</div>
						</div>
					</div>
				{/if}
			</section>
		{/if}

		<section class="fl-card grid gap-2" aria-labelledby="members-title">
			<h2 class="fl-h2 mb-2" id="members-title">
				{data.members.length === 1 ? '1 person' : `${data.members.length} people`}
			</h2>
			<ul class="m-0 grid list-none gap-0 p-0" role="list">
				{#each data.members as member (member.userId)}
					{@const isSelf = member.userId === data.currentUserId}
					<li class="flex flex-wrap items-center gap-3 border-t border-line py-3 first:border-t-0">
						{#if member.image}
							<img src={member.image} alt="" width="36" height="36" referrerpolicy="no-referrer" class="h-9 w-9 flex-none rounded-full object-cover" />
						{:else}
							<span class="grid h-9 w-9 flex-none place-items-center rounded-full bg-accent-tint font-mono text-xs font-medium text-on-accent-tint" aria-hidden="true">
								{initials(member.name || member.email)}
							</span>
						{/if}
						<div class="min-w-0 flex-1">
							<p class="m-0 truncate font-semibold">{member.name}{isSelf ? ' (you)' : ''}</p>
							<p class="fl-muted m-0 truncate text-sm">{member.email}</p>
						</div>

						{#if data.canManage && member.role !== 'owner'}
							<form method="POST" action="?/changeRole" use:enhance class="m-0">
								<input type="hidden" name="userId" value={member.userId} />
								<label class="sr-only" for="role-{member.userId}">Role of {member.name}</label>
								<select
									id="role-{member.userId}"
									name="role"
									class="fl-input !h-9 !w-auto"
									value={member.role}
									onchange={(e) => e.currentTarget.form?.requestSubmit()}
								>
									{#each ASSIGNABLE_ROLES as r (r)}
										<option value={r}>{ROLE_LABELS[r]}</option>
									{/each}
								</select>
							</form>
						{:else}
							<span class="fl-badge fl-badge--plain {member.role === 'owner' ? 'fl-badge--live' : 'fl-badge--off'}">
								{ROLE_LABELS[member.role]}
							</span>
						{/if}

						{#if member.role !== 'owner' && (data.canManage || isSelf)}
							<form
								method="POST"
								action="?/removeMember"
								use:enhance
								class="m-0"
								onsubmit={(e) => {
									const question = isSelf
										? `Leave ${data.workspace.name}? You'll need a new invite to come back.`
										: `Remove ${member.name} from ${data.workspace.name}?`;
									if (!confirm(question)) e.preventDefault();
								}}
							>
								<input type="hidden" name="userId" value={member.userId} />
								<button type="submit" class="fl-btn fl-btn--ghost fl-btn--sm">
									{isSelf ? 'Leave' : 'Remove'}
								</button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		</section>

		{#if data.canManage && data.invites.length > 0}
			<section class="fl-card grid gap-2" aria-labelledby="invites-title">
				<h2 class="fl-h2 mb-2" id="invites-title">Pending invites</h2>
				<ul class="m-0 grid list-none gap-0 p-0" role="list">
					{#each data.invites as invite (invite.id)}
						<li class="flex flex-wrap items-center gap-3 border-t border-line py-3 first:border-t-0">
							<span class="grid h-9 w-9 flex-none place-items-center rounded-full bg-surface-2 text-fg-muted" aria-hidden="true">
								<Icon name="mail" size={16} />
							</span>
							<div class="min-w-0 flex-1">
								<p class="m-0 truncate font-semibold">{invite.email}</p>
								<p class="fl-muted m-0 truncate text-sm">
									{ROLE_LABELS[invite.role]} · expires {formatDate(invite.expiresAt)}{invite.invitedBy
										? ` · invited by ${invite.invitedBy}`
										: ''}
								</p>
							</div>
							<form method="POST" action="?/resendInvite" use:enhance={() => async ({ update }) => update({ reset: false })} class="m-0">
								<input type="hidden" name="inviteId" value={invite.id} />
								<button type="submit" class="fl-btn fl-btn--ghost fl-btn--sm">Send again</button>
							</form>
							<form method="POST" action="?/revokeInvite" use:enhance class="m-0">
								<input type="hidden" name="inviteId" value={invite.id} />
								<button type="submit" class="fl-btn fl-btn--ghost fl-btn--sm">Cancel</button>
							</form>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		<section aria-labelledby="roles-title">
			<h2 class="fl-overline" id="roles-title">Roles</h2>
			<dl class="mt-3 grid gap-2 text-sm">
				{#each ROLES as r (r)}
					<div class="flex gap-3">
						<dt class="w-16 flex-none font-semibold">{ROLE_LABELS[r]}</dt>
						<dd class="fl-muted m-0">{ROLE_DESCRIPTIONS[r]}</dd>
					</div>
				{/each}
			</dl>
		</section>
	</div>
</WorkspaceShell>
