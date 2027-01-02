PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_video_scripts (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('youtube','tiktok','instagram','facebook','linkedin','general')),
 language TEXT NOT NULL DEFAULT 'Roman Urdu',
 tone TEXT NOT NULL CHECK(tone IN ('educational','storytelling','professional','friendly','documentary','promotional')),
 estimated_minutes INTEGER NOT NULL CHECK(estimated_minutes BETWEEN 1 AND 60),
 script_json TEXT NOT NULL,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_video_scripts_workspace_created ON v2_video_scripts(workspace_id,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='STRUCTURED_SCRIPT_DRAFTS',test_evidence='Workspace-scoped video script draft builder structures hook, intro, user-supplied key points, summary, CTA, time estimates and production reminders by platform/tone/language; persists drafts. Template-based structure only, not external AI-generated prose. UI public/video-script-writer.html; API functions/api/v2/video-script-writer.js; tests scripts/test-video-script-writer.mjs; migration 0152.',updated_at=CURRENT_TIMESTAMP WHERE module_key='video_script_writer';
