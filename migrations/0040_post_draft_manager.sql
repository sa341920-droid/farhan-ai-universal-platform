PRAGMA foreign_keys = ON;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_channels_id_workspace_drafts ON v2_channels(id,workspace_id);
CREATE TABLE IF NOT EXISTS v2_post_drafts (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 channel_id TEXT, platform TEXT NOT NULL CHECK(platform IN ('facebook','instagram','tiktok','youtube','whatsapp','snapchat','linkedin','pinterest','x','telegram','google_business','other')),
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 200), content_type TEXT NOT NULL DEFAULT 'post',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending_approval','approved','rejected','archived')),
 approved_by TEXT REFERENCES v2_users(id), approved_at TEXT, created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(id,workspace_id),
 FOREIGN KEY(channel_id,workspace_id) REFERENCES v2_channels(id,workspace_id) ON DELETE RESTRICT
);
CREATE TABLE IF NOT EXISTS v2_post_draft_versions (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 draft_id TEXT NOT NULL, version_number INTEGER NOT NULL CHECK(version_number>0),
 caption TEXT NOT NULL DEFAULT '', hashtags TEXT NOT NULL DEFAULT '', call_to_action TEXT NOT NULL DEFAULT '',
 version_notes TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(workspace_id,draft_id,version_number),
 FOREIGN KEY(draft_id,workspace_id) REFERENCES v2_post_drafts(id,workspace_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_v2_post_drafts_status ON v2_post_drafts(workspace_id,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_post_draft_versions ON v2_post_draft_versions(workspace_id,draft_id,version_number DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_post_draft_channel BEFORE INSERT ON v2_post_drafts WHEN NEW.channel_id IS NOT NULL
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_channels c WHERE c.id=NEW.channel_id AND c.workspace_id=NEW.workspace_id AND c.platform=NEW.platform) THEN RAISE(ABORT,'draft channel must match workspace and platform') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped social post drafts with immutable numbered content versions, channel/platform validation, submit/approve/reject/archive lifecycle, creator/editor permissions, manager review, audit, UI and tests; migration 0040. No AI generation or external publishing.',updated_at=CURRENT_TIMESTAMP WHERE module_key='post_draft_manager';
