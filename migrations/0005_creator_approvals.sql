PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_creator_approvals (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 content_id TEXT NOT NULL REFERENCES v2_creator_content(id) ON DELETE CASCADE,
 requested_by TEXT NOT NULL REFERENCES v2_users(id),
 reviewed_by TEXT REFERENCES v2_users(id),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','cancelled')),
 request_note TEXT, review_note TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_v2_creator_approvals_workspace ON v2_creator_approvals(workspace_id,status,created_at);
CREATE INDEX IF NOT EXISTS idx_v2_creator_approvals_content ON v2_creator_approvals(content_id,created_at);
