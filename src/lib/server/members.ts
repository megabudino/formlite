import { createHash, randomBytes, randomUUID } from 'crypto';
import db from '$lib/db';
import { ASSIGNABLE_ROLES, can, type AssignableRole, type Role } from '$lib/roles';
import { getWorkspaceRole } from './access';

// People in a workspace and pending invites. Permission rules live here, so every page that
// changes membership enforces the same ones:
// - only roles with `manageMembers` (owner, admin) invite, change roles and remove people;
// - nobody changes or removes the owner;
// - anyone but the owner can leave a workspace.

export const INVITE_TTL_DAYS = 7;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface WorkspaceMember {
	userId: string;
	name: string;
	email: string;
	image: string | null;
	role: Role;
	joinedAt: string;
}

export interface PendingInvite {
	id: string;
	email: string;
	role: AssignableRole;
	invitedBy: string | null;
	createdAt: string;
	expiresAt: string;
}

export function hashInviteToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

export function normalizeEmail(email: string): string {
	return email.trim().toLowerCase();
}

/** The owner first, then everyone else by role and name. */
export function listMembers(workspaceId: string): WorkspaceMember[] {
	return db
		.prepare(
			`SELECT u.id AS userId, u.name, u.email, u.image, 'owner' AS role, w.created_at AS joinedAt, 0 AS rank
			FROM workspaces w JOIN user u ON u.id = w.owner_id
			WHERE w.id = ?
			UNION ALL
			SELECT u.id, u.name, u.email, u.image, m.role, m.created_at,
				CASE m.role WHEN 'admin' THEN 1 WHEN 'member' THEN 2 ELSE 3 END
			FROM workspace_members m JOIN user u ON u.id = m.user_id
			WHERE m.workspace_id = ?
			ORDER BY rank, name COLLATE NOCASE`
		)
		.all(workspaceId, workspaceId)
		.map((row) => {
			const { rank: _rank, ...member } = row as WorkspaceMember & { rank: number };
			return member;
		});
}

/** Invites not yet accepted and not expired, newest first. */
export function listPendingInvites(workspaceId: string): PendingInvite[] {
	return db
		.prepare(
			`SELECT i.id, i.email, i.role, u.name AS invitedBy, i.created_at AS createdAt, i.expires_at AS expiresAt
			FROM workspace_invites i LEFT JOIN user u ON u.id = i.invited_by
			WHERE i.workspace_id = ? AND i.expires_at > datetime('now')
			ORDER BY i.created_at DESC`
		)
		.all(workspaceId) as PendingInvite[];
}

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

function canManage(actorId: string, workspaceId: string): boolean {
	return can(getWorkspaceRole(actorId, workspaceId), 'manageMembers');
}

/**
 * Creates an invite and returns its token, to put in the link. Inviting an address that already
 * has a pending invite replaces it, so the old link stops working.
 */
export function createInvite(
	actorId: string,
	workspaceId: string,
	rawEmail: string,
	role: string
): Result<{ token: string; email: string; role: AssignableRole }> {
	if (!canManage(actorId, workspaceId)) {
		return { ok: false, error: 'Only the owner and admins can invite people.' };
	}
	const email = normalizeEmail(rawEmail);
	if (!EMAIL_PATTERN.test(email)) {
		return { ok: false, error: 'Enter a valid email address.' };
	}
	if (!(ASSIGNABLE_ROLES as readonly string[]).includes(role)) {
		return { ok: false, error: 'Choose a role.' };
	}
	const alreadyIn = listMembers(workspaceId).some((m) => normalizeEmail(m.email) === email);
	if (alreadyIn) {
		return { ok: false, error: `${email} is already in this workspace.` };
	}

	const token = randomBytes(32).toString('base64url');
	const replace = db.transaction(() => {
		db.prepare('DELETE FROM workspace_invites WHERE workspace_id = ? AND email = ?').run(workspaceId, email);
		db.prepare(
			`INSERT INTO workspace_invites (id, workspace_id, email, role, token_hash, invited_by, expires_at)
			VALUES (?, ?, ?, ?, ?, ?, datetime('now', ?))`
		).run(randomUUID(), workspaceId, email, role, hashInviteToken(token), actorId, `+${INVITE_TTL_DAYS} days`);
	});
	replace();
	return { ok: true, token, email, role: role as AssignableRole };
}

/** A pending invite by id, for sending it again with a fresh link. */
export function getPendingInvite(workspaceId: string, inviteId: string): PendingInvite | null {
	return listPendingInvites(workspaceId).find((i) => i.id === inviteId) ?? null;
}

export function revokeInvite(actorId: string, workspaceId: string, inviteId: string): Result {
	if (!canManage(actorId, workspaceId)) {
		return { ok: false, error: 'Only the owner and admins can cancel invites.' };
	}
	db.prepare('DELETE FROM workspace_invites WHERE id = ? AND workspace_id = ?').run(inviteId, workspaceId);
	return { ok: true };
}

export function changeMemberRole(actorId: string, workspaceId: string, userId: string, role: string): Result {
	if (!canManage(actorId, workspaceId)) {
		return { ok: false, error: 'Only the owner and admins can change roles.' };
	}
	if (!(ASSIGNABLE_ROLES as readonly string[]).includes(role)) {
		return { ok: false, error: 'Choose a role.' };
	}
	const result = db
		.prepare('UPDATE workspace_members SET role = ? WHERE workspace_id = ? AND user_id = ?')
		.run(role, workspaceId, userId);
	// No row: the target is the owner, or not in the workspace.
	if (result.changes === 0) {
		return { ok: false, error: "This person's role can't be changed." };
	}
	return { ok: true };
}

/** Removes someone, or lets a member leave when actor and target are the same person. */
export function removeMember(actorId: string, workspaceId: string, userId: string): Result {
	if (actorId !== userId && !canManage(actorId, workspaceId)) {
		return { ok: false, error: 'Only the owner and admins can remove people.' };
	}
	const result = db
		.prepare('DELETE FROM workspace_members WHERE workspace_id = ? AND user_id = ?')
		.run(workspaceId, userId);
	if (result.changes === 0) {
		return {
			ok: false,
			error: getWorkspaceRole(userId, workspaceId) === 'owner'
				? "The owner can't be removed from their workspace."
				: 'This person is not in the workspace.'
		};
	}
	return { ok: true };
}

export interface InviteDetails {
	id: string;
	workspaceId: string;
	workspaceName: string;
	email: string;
	role: AssignableRole;
	invitedBy: string | null;
	expired: boolean;
}

/** The invite a link points to, expired or not. Null when the token matches nothing. */
export function findInviteByToken(token: string): InviteDetails | null {
	if (!token) return null;
	const row = db
		.prepare(
			`SELECT i.id, i.workspace_id AS workspaceId, w.name AS workspaceName, i.email, i.role,
				u.name AS invitedBy, i.expires_at <= datetime('now') AS expired
			FROM workspace_invites i
			JOIN workspaces w ON w.id = i.workspace_id
			LEFT JOIN user u ON u.id = i.invited_by
			WHERE i.token_hash = ?`
		)
		.get(hashInviteToken(token)) as (Omit<InviteDetails, 'expired'> & { expired: number }) | undefined;
	return row ? { ...row, expired: row.expired === 1 } : null;
}

/** Adds the user to the invite's workspace with the invited role and uses up the invite. */
export function acceptInvite(invite: InviteDetails, userId: string): void {
	const accept = db.transaction(() => {
		// The owner accepting an invite to their own workspace keeps being the owner.
		if (getWorkspaceRole(userId, invite.workspaceId) !== 'owner') {
			db.prepare(
				`INSERT INTO workspace_members (workspace_id, user_id, role) VALUES (?, ?, ?)
				ON CONFLICT (workspace_id, user_id) DO UPDATE SET role = excluded.role`
			).run(invite.workspaceId, userId, invite.role);
		}
		db.prepare('DELETE FROM workspace_invites WHERE id = ?').run(invite.id);
	});
	accept();
}
