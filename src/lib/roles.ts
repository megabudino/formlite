// Workspace roles and what each one may do. Shared by the server (to enforce) and the UI (to hide
// what a role can't use). The owner is the person who created the workspace; the other roles come
// from workspace_members.

export const ROLES = ['owner', 'admin', 'member', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

/** Roles that can be given to someone through an invite or a role change. */
export const ASSIGNABLE_ROLES = ['admin', 'member', 'viewer'] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export type Permission =
	/** See forms, submissions, spam and stats. */
	| 'view'
	/** Create and delete forms, change their settings, delete submissions and spam. */
	| 'edit'
	/** Invite people, change their role, remove them. */
	| 'manageMembers';

const PERMISSIONS: Record<Role, readonly Permission[]> = {
	owner: ['view', 'edit', 'manageMembers'],
	admin: ['view', 'edit', 'manageMembers'],
	member: ['view', 'edit'],
	viewer: ['view']
};

export function can(role: Role | null | undefined, permission: Permission): boolean {
	return !!role && PERMISSIONS[role].includes(permission);
}

export function isAssignableRole(value: unknown): value is AssignableRole {
	return typeof value === 'string' && (ASSIGNABLE_ROLES as readonly string[]).includes(value);
}

export const ROLE_LABELS: Record<Role, string> = {
	owner: 'Owner',
	admin: 'Admin',
	member: 'Member',
	viewer: 'Viewer'
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
	owner: 'Created the workspace. Can do everything.',
	admin: 'Manages forms and people: can invite, change roles and remove members.',
	member: 'Creates and edits forms, reads and deletes submissions.',
	viewer: 'Reads submissions and stats. Changes nothing.'
};
