PRAGMA foreign_keys = ON;
-- Internal publishing calendar only. No worker sends content to external platforms.
CREATE TABLE IF NOT EXISTS v2_creator_schedule (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 content_id TEXT NOT NULL REFERENCES v2_creator_content(id) ON DELETE CASCADE,
 channel_id TEXT NOT NULL REFERENCES v2_channels(id) ON DELETE CASCADE,
 scheduled_for TEXT NOT NULL,
 timezone TEXT NOT NULL DEFAULT 'Asia/Karachi',
 status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','cancelled')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(content_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_creator_schedule_due ON v2_creator_schedule(workspace_id,status,scheduled_for);
