PRAGMA foreign_keys = ON;
-- Workspace invitations are additive and expire automatically; no existing rows are modified.
CREATE TABLE IF NOT EXISTS v2_workspace_invitations (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 email TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('admin','manager','editor','viewer')),
 token_hash TEXT NOT NULL UNIQUE,
 invited_by TEXT NOT NULL REFERENCES v2_users(id),
 expires_at TEXT NOT NULL,
 accepted_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_workspace_invites_pending
 ON v2_workspace_invitations(workspace_id,email,expires_at) WHERE accepted_at IS NULL;
