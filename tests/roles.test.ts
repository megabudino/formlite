import test from 'node:test';
import assert from 'node:assert/strict';
import { ASSIGNABLE_ROLES, ROLES, can, isAssignableRole } from '../src/lib/roles.ts';

test('each role has exactly its permissions', () => {
	const table = Object.fromEntries(
		ROLES.map((role) => [role, (['view', 'edit', 'manageMembers'] as const).filter((p) => can(role, p))])
	);
	assert.deepEqual(table, {
		owner: ['view', 'edit', 'manageMembers'],
		admin: ['view', 'edit', 'manageMembers'],
		member: ['view', 'edit'],
		viewer: ['view']
	});
});

test('no role means no access', () => {
	assert.equal(can(null, 'view'), false);
	assert.equal(can(undefined, 'view'), false);
});

test('owner can never be given through an invite or a role change', () => {
	assert.deepEqual([...ASSIGNABLE_ROLES], ['admin', 'member', 'viewer']);
	assert.equal(isAssignableRole('owner'), false);
	assert.equal(isAssignableRole('admin'), true);
	assert.equal(isAssignableRole(42), false);
});
