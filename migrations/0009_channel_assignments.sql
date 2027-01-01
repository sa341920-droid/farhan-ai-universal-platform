PRAGMA foreign_keys = ON;
-- Per-channel team assignments are additive. Workspace roles remain the upper-level boundary.
CREATE TABLE IF NOT EXISTS v2_channel_assignments (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 channel_id TEXT NOT NULL REFERENCES v2_channels(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES v2_users(id) ON DELETE CASCADE,
 role TEXT NOT NULL CHECK(role IN ('manager','editor','viewer')),
 assigned_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(channel_id,user_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_channel_assignments_user
 ON v2_channel_assignments(workspace_id,user_id,channel_id);
