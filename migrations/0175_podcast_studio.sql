PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_podcast_episodes (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 format TEXT NOT NULL CHECK(format IN ('interview','solo','panel','narrative','roundtable','other')),
 duration_minutes INTEGER NOT NULL CHECK(duration_minutes BETWEEN 5 AND 240),
 host TEXT NOT NULL,
 guests TEXT NOT NULL DEFAULT '',
 topic TEXT NOT NULL,
 segments TEXT NOT NULL,
 intro_outro TEXT NOT NULL DEFAULT '',
 show_notes TEXT NOT NULL DEFAULT '',
 call_to_action TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','planned','recorded','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_podcast_episodes_workspace_status ON v2_podcast_episodes(workspace_id,status,updated_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='PODCAST_EPISODE_PLANNING_ONLY',test_evidence='Workspace-scoped podcast episode planner captures format, duration, host, guests, topic, segment rundown, intro/outro, show notes, CTA and draft/planned/recorded/archived status. No audio recording/editing, hosting or RSS publishing claim. UI public/podcast-studio.html; API functions/api/v2/podcast-studio.js; tests scripts/test-podcast-studio.mjs; migration 0175.',updated_at=CURRENT_TIMESTAMP WHERE module_key='podcast_studio';
