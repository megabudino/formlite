import type { Actions, PageServerLoad } from './$types';
import { fail, redirect } from '@sveltejs/kit';
import { randomUUID } from 'crypto';
import { hashPassword } from 'better-auth/crypto';
import db from '$lib/db';
import { acceptInvite, findInviteByToken, normalizeEmail, type InviteDetails } from '$lib/server/members';
import { getSsoConfig, isPasswordLoginEnabled } from '$lib/server/sso';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '$lib/roles';

// Opening an invite link. Four cases:
// - signed in with the invited email: accept with one click;
// - signed in as someone else: log out first (links can be forwarded, so the email must match);
// - not signed in, the email has an account: log in, then come back here;
// - not signed in, no account yet: create one here (password, or SSO when it's set up).

function accountExists(email: string): boolean {
	return !!db.prepare('SELECT 1 FROM user WHERE lower(email) = ? LIMIT 1').get(normalizeEmail(email));
}

function loadInvite(token: string): InviteDetails | null {
	const invite = findInviteByToken(token);
	return invite && !invite.expired ? invite : null;
}

/** Login page that returns to the workspace (or to this invite) afterwards. */
function loginUrl(params: Record<string, string>): string {
	return `/auth/login?${new URLSearchParams(params)}`;
}

export const load: PageServerLoad = async ({ params, locals }) => {
	const found = findInviteByToken(params.token);
	if (!found) return { status: 'invalid' as const };
	if (found.expired) return { status: 'expired' as const, workspaceName: found.workspaceName };

	const sso = getSsoConfig();
	const user = locals.user;
	const emailMatches = !!user && normalizeEmail(user.email) === normalizeEmail(found.email);

	return {
		status: 'pending' as const,
		workspaceName: found.workspaceName,
		invitedBy: found.invitedBy,
		email: found.email,
		role: { label: ROLE_LABELS[found.role], description: ROLE_DESCRIPTIONS[found.role] },
		signedInAs: user?.email ?? null,
		emailMatches,
		hasAccount: emailMatches || accountExists(found.email),
		loginUrl: loginUrl({ email: found.email, redirect: `/invite/${params.token}` }),
		passwordLogin: isPasswordLoginEnabled(),
		ssoLabel: sso?.label ?? null
	};
};

export const actions: Actions = {
	// Signed in with the invited email.
	accept: async ({ params, locals }) => {
		const invite = loadInvite(params.token);
		if (!invite) return fail(400, { error: 'This invite is no longer valid.' });
		const user = locals.user;
		if (!user || normalizeEmail(user.email) !== normalizeEmail(invite.email)) {
			return fail(403, { error: `This invite is for ${invite.email}.` });
		}
		acceptInvite(invite, user.id);
		throw redirect(303, `/workspaces/${invite.workspaceId}`);
	},

	// No account yet: create one with the invited email, join, then log in.
	createAccount: async ({ params, request, locals }) => {
		const invite = loadInvite(params.token);
		if (!invite) return fail(400, { error: 'This invite is no longer valid.' });
		if (locals.user) return fail(400, { error: 'Log out first to create a new account.' });
		if (accountExists(invite.email)) {
			return fail(400, { error: `${invite.email} already has an account. Log in to accept the invite.` });
		}

		const formData = await request.formData();
		const method = formData.get('method')?.toString() === 'sso' ? 'sso' : 'password';
		const name = formData.get('name')?.toString().trim() ?? '';
		const password = formData.get('password')?.toString() ?? '';
		const confirmPassword = formData.get('confirmPassword')?.toString() ?? '';

		const fieldErrors: Record<string, string> = {};
		if (!name) fieldErrors.name = 'Name is required';
		else if (name.length > 100) fieldErrors.name = 'Keep the name under 100 characters';

		if (method === 'sso') {
			if (!getSsoConfig()) return fail(400, { error: 'Single sign-on is not set up on this server.' });
		} else {
			if (!isPasswordLoginEnabled()) {
				return fail(400, { error: 'Password login is turned off. Use single sign-on.' });
			}
			if (password.length < 8) fieldErrors.password = 'Password must be at least 8 characters';
			if (password !== confirmPassword) fieldErrors.confirmPassword = 'Passwords do not match';
		}
		if (Object.keys(fieldErrors).length > 0) return fail(400, { fieldErrors, name });

		const userId = randomUUID();
		const passwordHash = method === 'password' ? await hashPassword(password) : null;
		const create = db.transaction(() => {
			// The email counts as verified: the invite link reached it (or the inviter vouched for it).
			// SSO needs a verified email to link the provider identity on first login.
			db.prepare(
				`INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt)
				VALUES (?, ?, ?, 1, datetime('now'), datetime('now'))`
			).run(userId, name, normalizeEmail(invite.email));
			if (passwordHash) {
				db.prepare(
					`INSERT INTO account (id, userId, accountId, providerId, password, createdAt, updatedAt)
					VALUES (?, ?, ?, 'credential', ?, datetime('now'), datetime('now'))`
				).run(randomUUID(), userId, userId, passwordHash);
			}
			acceptInvite(invite, userId);
		});
		create();

		throw redirect(
			303,
			loginUrl({
				email: invite.email,
				redirect: `/workspaces/${invite.workspaceId}`,
				invited: method
			})
		);
	}
};
