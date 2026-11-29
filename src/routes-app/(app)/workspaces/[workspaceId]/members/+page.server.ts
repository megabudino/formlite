import type { Actions, PageServerLoad } from './$types';
import { error, fail, redirect } from '@sveltejs/kit';
import { getWorkspace, listWorkspaceForms } from '$lib/server/workspaces';
import {
	changeMemberRole,
	createInvite,
	getPendingInvite,
	listMembers,
	listPendingInvites,
	removeMember,
	revokeInvite
} from '$lib/server/members';
import { buildInviteEmail } from '$lib/server/invite-email';
import { sendEmail } from '$lib/email';
import { can, type AssignableRole } from '$lib/roles';

export const load: PageServerLoad = async ({ params, locals }) => {
	const user = locals.user;
	if (!user) throw redirect(302, '/auth/login');

	const workspace = getWorkspace(user.id, params.workspaceId);
	if (!workspace) throw error(404, 'Workspace not found');

	const canManage = can(workspace.role, 'manageMembers');

	return {
		workspace: { id: workspace.id, name: workspace.name, role: workspace.role },
		forms: listWorkspaceForms(user.id, workspace.id),
		members: listMembers(workspace.id),
		// Who else was invited is the managers' business.
		invites: canManage ? listPendingInvites(workspace.id) : [],
		canManage,
		currentUserId: user.id
	};
};

// Sends the invite email. The link is returned either way: it can be copied and shared by hand
// when email isn't set up or the message doesn't arrive.
async function deliverInvite(
	url: URL,
	workspaceName: string,
	inviterName: string,
	invite: { token: string; email: string; role: AssignableRole }
) {
	const inviteUrl = new URL(`/invite/${invite.token}`, url.origin).href;
	const sent = await sendEmail(
		invite.email,
		buildInviteEmail({ workspaceName, inviterName, role: invite.role, url: inviteUrl })
	);
	return { inviteUrl, inviteEmail: invite.email, emailSent: sent.success };
}

export const actions: Actions = {
	invite: async ({ params, locals, request, url }) => {
		const user = locals.user;
		if (!user) throw redirect(302, '/auth/login');
		const workspace = getWorkspace(user.id, params.workspaceId);
		if (!workspace) throw error(404, 'Workspace not found');

		const formData = await request.formData();
		const email = formData.get('email')?.toString() ?? '';
		const role = formData.get('role')?.toString() ?? '';

		const result = createInvite(user.id, workspace.id, email, role);
		if (!result.ok) return fail(400, { inviteError: result.error, email, role });

		return { invited: await deliverInvite(url, workspace.name, user.name, result) };
	},

	resendInvite: async ({ params, locals, request, url }) => {
		const user = locals.user;
		if (!user) throw redirect(302, '/auth/login');
		const workspace = getWorkspace(user.id, params.workspaceId);
		if (!workspace) throw error(404, 'Workspace not found');

		const inviteId = (await request.formData()).get('inviteId')?.toString() ?? '';
		const pending = getPendingInvite(workspace.id, inviteId);
		if (!pending) return fail(400, { memberError: 'This invite is no longer pending.' });

		// A fresh token: the previous link stops working, and the 7 days start again.
		const result = createInvite(user.id, workspace.id, pending.email, pending.role);
		if (!result.ok) return fail(400, { memberError: result.error });

		return { invited: await deliverInvite(url, workspace.name, user.name, result) };
	},

	revokeInvite: async ({ params, locals, request }) => {
		const user = locals.user;
		if (!user) throw redirect(302, '/auth/login');

		const inviteId = (await request.formData()).get('inviteId')?.toString() ?? '';
		const result = revokeInvite(user.id, params.workspaceId, inviteId);
		if (!result.ok) return fail(403, { memberError: result.error });
		return { revoked: true };
	},

	changeRole: async ({ params, locals, request }) => {
		const user = locals.user;
		if (!user) throw redirect(302, '/auth/login');

		const formData = await request.formData();
		const userId = formData.get('userId')?.toString() ?? '';
		const role = formData.get('role')?.toString() ?? '';
		const result = changeMemberRole(user.id, params.workspaceId, userId, role);
		if (!result.ok) return fail(403, { memberError: result.error });
		return { roleChanged: true };
	},

	removeMember: async ({ params, locals, request }) => {
		const user = locals.user;
		if (!user) throw redirect(302, '/auth/login');

		const userId = (await request.formData()).get('userId')?.toString() ?? '';
		const result = removeMember(user.id, params.workspaceId, userId);
		if (!result.ok) return fail(403, { memberError: result.error });

		// Leaving: the workspace is no longer yours to look at.
		if (userId === user.id) throw redirect(303, '/');
		return { removed: true };
	}
};
