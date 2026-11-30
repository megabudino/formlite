import db from '$lib/db';
import type { Role } from '$lib/roles';

// Who can reach a workspace or a form. A workspace is reachable by its owner and its members;
// a form by anyone who can reach its workspace. Forms not yet moved into a workspace (see
// /migrate) stay private to the person who created them.

/** SQL subquery: ids of the workspaces a user can reach. Takes the user id twice. */
export const ACCESSIBLE_WORKSPACES_SQL = `SELECT w.id FROM workspaces w
	WHERE w.owner_id = ? OR w.id IN (SELECT workspace_id FROM workspace_members WHERE user_id = ?)`;

/**
 * SQL condition on a forms table aliased `f`: the user can reach the form.
 * Bind the parameters from `formAccessParams(userId)`.
 */
export const FORM_ACCESS_SQL = `(f.workspace_id IN (${ACCESSIBLE_WORKSPACES_SQL})
	OR (f.workspace_id IS NULL AND f.user_id = ?))`;

export function formAccessParams(userId: string): [string, string, string] {
	return [userId, userId, userId];
}

/** SQL expression: the user's role in workspace `w`, or NULL. Takes the user id twice. */
export const WORKSPACE_ROLE_SQL = `CASE WHEN w.owner_id = ? THEN 'owner'
	ELSE (SELECT m.role FROM workspace_members m WHERE m.workspace_id = w.id AND m.user_id = ?) END`;

export function getWorkspaceRole(userId: string, workspaceId: string): Role | null {
	const row = db
		.prepare(`SELECT ${WORKSPACE_ROLE_SQL} AS role FROM workspaces w WHERE w.id = ?`)
		.get(userId, userId, workspaceId) as { role: Role | null } | undefined;
	return row?.role ?? null;
}

export interface FormAccess {
	formId: string;
	workspaceId: string | null;
	role: Role;
}

/** The user's role on a form, through its workspace. Null when the form is out of reach. */
export function getFormAccess(userId: string, formId: string): FormAccess | null {
	const row = db
		.prepare('SELECT id, user_id, workspace_id FROM forms WHERE id = ?')
		.get(formId) as { id: string; user_id: string; workspace_id: string | null } | undefined;
	if (!row) return null;

	if (row.workspace_id === null) {
		return row.user_id === userId ? { formId: row.id, workspaceId: null, role: 'owner' } : null;
	}

	const role = getWorkspaceRole(userId, row.workspace_id);
	return role ? { formId: row.id, workspaceId: row.workspace_id, role } : null;
}
