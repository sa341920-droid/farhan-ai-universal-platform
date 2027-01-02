PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_storyboards (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('youtube','tiktok','instagram','facebook','other')),
 format TEXT NOT NULL CHECK(format IN ('standard','vertical','square','cinematic')),
 total_duration_seconds INTEGER NOT NULL CHECK(total_duration_seconds BETWEEN 1 AND 3600),
 scenes_json TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','ready','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_storyboards_workspace_status ON v2_storyboards(workspace_id,status,updated_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='SCENE_BREAKDOWN_PLANNING_ONLY',test_evidence='Workspace-scoped storyboard builder validates up to 40 scenes and 60 minutes total; stores visual descriptions, duration, narration and on-screen text, with platform/format and manager-controlled status. No video rendering or media generation claim. UI public/storyboard-creator.html; API functions/api/v2/storyboard-creator.js; tests scripts/test-storyboard-creator.mjs; migration 0180.',updated_at=CURRENT_TIMESTAMP WHERE module_key='storyboard_creator';
