PRAGMA foreign_keys = ON;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_platform_accounts_id_workspace_metrics ON v2_platform_accounts(id,workspace_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_channels_id_workspace_metrics ON v2_channels(id,workspace_id);
CREATE TABLE IF NOT EXISTS v2_social_metrics_snapshots (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 platform TEXT NOT NULL CHECK(platform IN ('facebook','instagram','tiktok','youtube','whatsapp','snapchat','linkedin','pinterest','x','telegram','google_business','other')),
 account_id TEXT, channel_id TEXT, snapshot_date TEXT NOT NULL,
 followers INTEGER NOT NULL DEFAULT 0 CHECK(followers>=0), impressions INTEGER NOT NULL DEFAULT 0 CHECK(impressions>=0),
 reach INTEGER NOT NULL DEFAULT 0 CHECK(reach>=0), engagements INTEGER NOT NULL DEFAULT 0 CHECK(engagements>=0),
 clicks INTEGER NOT NULL DEFAULT 0 CHECK(clicks>=0), video_views INTEGER NOT NULL DEFAULT 0 CHECK(video_views>=0),
 leads INTEGER NOT NULL DEFAULT 0 CHECK(leads>=0), conversions INTEGER NOT NULL DEFAULT 0 CHECK(conversions>=0),
 revenue REAL NOT NULL DEFAULT 0 CHECK(revenue>=0), currency TEXT NOT NULL DEFAULT 'USD' CHECK(length(currency)=3),
 evidence_reference TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'manual' CHECK(source='manual'),
 recorded_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(account_id IS NOT NULL OR channel_id IS NOT NULL),
 FOREIGN KEY(account_id,workspace_id) REFERENCES v2_platform_accounts(id,workspace_id) ON DELETE RESTRICT,
 FOREIGN KEY(channel_id,workspace_id) REFERENCES v2_channels(id,workspace_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_v2_social_metrics_history ON v2_social_metrics_snapshots(workspace_id,platform,snapshot_date DESC);
CREATE INDEX IF NOT EXISTS idx_v2_social_metrics_account ON v2_social_metrics_snapshots(workspace_id,account_id,snapshot_date DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_social_metrics_target BEFORE INSERT ON v2_social_metrics_snapshots
BEGIN
 SELECT CASE WHEN NEW.account_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM v2_platform_accounts a WHERE a.id=NEW.account_id AND a.workspace_id=NEW.workspace_id AND a.platform=NEW.platform) THEN RAISE(ABORT,'platform account must match workspace and platform') END;
 SELECT CASE WHEN NEW.channel_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM v2_channels c WHERE c.id=NEW.channel_id AND c.workspace_id=NEW.workspace_id AND c.platform=NEW.platform) THEN RAISE(ABORT,'channel must match workspace and platform') END;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped manual social metrics snapshots across 12 platforms, account/channel validation, followers/impressions/reach/engagement/clicks/views/leads/conversions/revenue, currency, evidence references, platform summaries, manager permissions, audit, UI and tests; migration 0043. No live analytics APIs.',updated_at=CURRENT_TIMESTAMP WHERE module_key='social_media_analytics';
