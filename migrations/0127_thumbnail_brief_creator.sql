PRAGMA foreign_keys = ON;
-- Workspace-scoped thumbnail and visual brief records; image rendering is a separate workflow.
CREATE TABLE IF NOT EXISTS v2_thumbnail_briefs (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('youtube','instagram','tiktok','facebook','general')),
 aspect_ratio TEXT NOT NULL CHECK(aspect_ratio IN ('16:9','1:1','9:16','4:5')),
 headline_text TEXT NOT NULL DEFAULT '',
 visual_subject TEXT NOT NULL,
 style TEXT NOT NULL DEFAULT '',
 color_notes TEXT NOT NULL DEFAULT '',
 target_audience TEXT NOT NULL DEFAULT '',
 prompt_text TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_thumbnail_briefs_workspace_status
 ON v2_thumbnail_briefs(workspace_id,status,updated_at DESC);
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped thumbnail creative briefs with platform, aspect ratio, headline overlay, visual subject, style, color notes, audience and image prompt; scripts/test-thumbnail-briefs.mjs; migration 0127. Image rendering/export is a separate workflow.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='thumbnail_brief_creator';
