import Database from 'better-sqlite3';

// Workspace sharing: people other than the owner, with a role, and pending email invites.
// The owner stays in workspaces.owner_id and never has a row here.
export const workspaceMembersSql = `CREATE TABLE IF NOT EXISTS workspace_members (
	workspace_id TEXT NOT NULL,
	user_id TEXT NOT NULL,
	role TEXT NOT NULL CHECK (role IN ('admin', 'member', 'viewer')),
	created_at TEXT NOT NULL DEFAULT (datetime('now')),
	PRIMARY KEY (workspace_id, user_id),
	FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
	FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_workspace_members_user_id ON workspace_members(user_id);

-- Only a hash of the invite token is stored; the token itself is in the link that was sent.
CREATE TABLE IF NOT EXISTS workspace_invites (
	id TEXT PRIMARY KEY,
	workspace_id TEXT NOT NULL,
	email TEXT NOT NULL,
	role TEXT NOT NULL CHECK (role IN ('admin', 'member', 'viewer')),
	token_hash TEXT NOT NULL UNIQUE,
	invited_by TEXT,
	created_at TEXT NOT NULL DEFAULT (datetime('now')),
	expires_at TEXT NOT NULL,
	FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE,
	FOREIGN KEY (invited_by) REFERENCES user(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_workspace_invites_workspace_email ON workspace_invites(workspace_id, email);`;

const migration = {
	id: '007_add_workspace_members',
	up(db: Database.Database) {
		db.exec(workspaceMembersSql);
	}
};

export { migration };
