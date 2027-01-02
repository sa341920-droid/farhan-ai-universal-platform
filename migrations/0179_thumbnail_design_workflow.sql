PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_thumbnail_briefs (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 video_title TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('youtube','facebook','tiktok','instagram','other')),
 target_audience TEXT NOT NULL,
 subject TEXT NOT NULL,
 visual_concept TEXT NOT NULL,
 overlay_text TEXT NOT NULL DEFAULT '',
 color_palette TEXT NOT NULL DEFAULT '',
 brand_asset_reference TEXT NOT NULL DEFAULT '',
 call_to_action TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','ready','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_thumbnail_briefs_workspace_status ON v2_thumbnail_briefs(workspace_id,status,updated_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='THUMBNAIL_DESIGN_BRIEF_ONLY',test_evidence='Workspace-scoped thumbnail design brief captures platform, video title, audience, subject, visual concept, overlay text, palette, brand asset reference and CTA with manager-controlled status. Recommends 16:9 / 1280x720. No image rendering or asset upload claim. UI public/thumbnail-design-workflow.html; API functions/api/v2/thumbnail-design-workflow.js; tests scripts/test-thumbnail-design-workflow.mjs; migration 0179.',updated_at=CURRENT_TIMESTAMP WHERE module_key='thumbnail_design_workflow';
