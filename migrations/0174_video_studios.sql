PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_video_studio_projects (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 project_type TEXT NOT NULL CHECK(project_type IN ('shorts','youtube_long_form')),
 platform TEXT NOT NULL CHECK(platform IN ('youtube','tiktok','instagram','facebook')),
 title TEXT NOT NULL,
 duration_seconds INTEGER NOT NULL CHECK(duration_seconds BETWEEN 15 AND 7200),
 audience TEXT NOT NULL,
 hook TEXT NOT NULL DEFAULT '',
 outline TEXT NOT NULL,
 call_to_action TEXT NOT NULL DEFAULT '',
 caption TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','planned','recorded','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_video_studio_workspace_type ON v2_video_studio_projects(workspace_id,project_type,status,updated_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='VIDEO_PRODUCTION_PLANNING_ONLY',test_evidence='Workspace-scoped short-form and YouTube long-form production planner stores platform, duration, audience, hook, script/outline, CTA, caption and production status. Validates duration/platform constraints. No video rendering, voice generation or platform upload claimed. UI public/shorts-studio.html and public/youtube-long-form-studio.html; API functions/api/v2/video-studio.js; tests scripts/test-video-studios.mjs; migration 0174.',updated_at=CURRENT_TIMESTAMP WHERE module_key IN ('shorts_studio','youtube_long_form_studio');
