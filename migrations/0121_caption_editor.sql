PRAGMA foreign_keys = ON;
-- Workspace-scoped social caption drafts; approval here does not publish to external platforms.
CREATE TABLE IF NOT EXISTS v2_caption_drafts (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('general','facebook','instagram','tiktok','youtube','linkedin','pinterest','whatsapp','x')),
 caption TEXT NOT NULL,
 hashtags_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(hashtags_json)),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_caption_drafts_workspace_status
 ON v2_caption_drafts(workspace_id,status,updated_at DESC);
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped caption editor with platform selection, caption text, hashtag JSON, draft/approved/archived states and scripts/test-caption-editor.mjs; migration 0121. Approval does not publish externally.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='caption_editor';
