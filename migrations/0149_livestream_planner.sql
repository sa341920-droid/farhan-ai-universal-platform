PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_livestreams (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('youtube','facebook','instagram','tiktok','linkedin','x','other')),
 start_at TEXT NOT NULL,
 timezone TEXT NOT NULL DEFAULT 'Asia/Karachi',
 status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','ready','completed','cancelled')),
 stream_url TEXT NOT NULL DEFAULT '',
 description TEXT NOT NULL DEFAULT '',
 checklist TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_livestreams_workspace_start ON v2_livestreams(workspace_id,start_at);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='PLANNING_AND_STATUS_TRACKING',test_evidence='Workspace-scoped livestream planner supports platform, scheduled start/timezone, stream URL, description, production checklist, list and status updates. It does not start or publish live streams; provider credentials and platform live APIs are not implied. UI public/livestream-planner.html; API functions/api/v2/livestream-planner.js; tests scripts/test-livestream-planner.mjs; migration 0149.' ,updated_at=CURRENT_TIMESTAMP WHERE module_key='livestream_planner';
