PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_content_calendar_items (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 channel_id TEXT, platform TEXT NOT NULL CHECK(platform IN ('facebook','instagram','tiktok','youtube','whatsapp','snapchat','linkedin','pinterest','x','telegram','google_business','other')),
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 200), content_type TEXT NOT NULL DEFAULT 'post' CHECK(content_type IN ('post','story','reel','short','video','carousel','live','article','other')),
 caption TEXT NOT NULL DEFAULT '', hashtags TEXT NOT NULL DEFAULT '', asset_reference TEXT NOT NULL DEFAULT '',
 scheduled_at TEXT, timezone TEXT NOT NULL DEFAULT 'Asia/Karachi',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending_approval','approved','rejected','scheduled','published','failed','cancelled')),
 approval_required INTEGER NOT NULL DEFAULT 1 CHECK(approval_required IN (0,1)),
 approved_by TEXT REFERENCES v2_users(id), approved_at TEXT, published_at TEXT, external_post_id TEXT,
 last_error TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(channel_id,workspace_id) REFERENCES v2_channels(id,workspace_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_v2_content_calendar_schedule ON v2_content_calendar_items(workspace_id,status,scheduled_at);
CREATE INDEX IF NOT EXISTS idx_v2_content_calendar_channel ON v2_content_calendar_items(workspace_id,channel_id,scheduled_at);
CREATE TRIGGER IF NOT EXISTS trg_v2_content_calendar_channel BEFORE INSERT ON v2_content_calendar_items WHEN NEW.channel_id IS NOT NULL
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_channels c WHERE c.id=NEW.channel_id AND c.workspace_id=NEW.workspace_id AND c.platform=NEW.platform) THEN RAISE(ABORT,'channel must match platform and workspace') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped multi-platform content calendar with channel validation, drafts, approvals, scheduled/published/failed/cancelled states, date/timezone, content/asset metadata, manager permissions, audit, UI and tests; migration 0039. Scheduling is a record only; no background publisher or social API.',updated_at=CURRENT_TIMESTAMP WHERE module_key='content_calendar';
