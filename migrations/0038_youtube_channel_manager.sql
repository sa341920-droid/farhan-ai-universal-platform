PRAGMA foreign_keys = ON;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_channels_id_workspace ON v2_channels(id,workspace_id);
CREATE TABLE IF NOT EXISTS v2_youtube_channel_settings (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 channel_id TEXT NOT NULL, content_language TEXT NOT NULL DEFAULT 'en', country_code TEXT NOT NULL DEFAULT 'PK',
 default_visibility TEXT NOT NULL DEFAULT 'private' CHECK(default_visibility IN ('private','unlisted','public')),
 default_category TEXT NOT NULL DEFAULT '', made_for_kids INTEGER NOT NULL DEFAULT 0 CHECK(made_for_kids IN (0,1)),
 comments_enabled INTEGER NOT NULL DEFAULT 1 CHECK(comments_enabled IN (0,1)),
 approval_required INTEGER NOT NULL DEFAULT 1 CHECK(approval_required IN (0,1)),
 human_review_required INTEGER NOT NULL DEFAULT 1 CHECK(human_review_required IN (0,1)),
 source_verification_required INTEGER NOT NULL DEFAULT 0 CHECK(source_verification_required IN (0,1)),
 upload_schedule_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(upload_schedule_json)),
 timezone TEXT NOT NULL DEFAULT 'Asia/Karachi', content_policy TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(workspace_id,channel_id),
 FOREIGN KEY(channel_id,workspace_id) REFERENCES v2_channels(id,workspace_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS v2_youtube_channel_metrics (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 channel_id TEXT NOT NULL, snapshot_date TEXT NOT NULL, subscribers INTEGER NOT NULL DEFAULT 0 CHECK(subscribers>=0),
 views INTEGER NOT NULL DEFAULT 0 CHECK(views>=0), watch_hours REAL NOT NULL DEFAULT 0 CHECK(watch_hours>=0),
 estimated_revenue REAL NOT NULL DEFAULT 0 CHECK(estimated_revenue>=0), currency TEXT NOT NULL DEFAULT 'USD' CHECK(length(currency)=3),
 evidence_reference TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'manual' CHECK(source='manual'),
 recorded_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,channel_id,snapshot_date),
 FOREIGN KEY(channel_id,workspace_id) REFERENCES v2_channels(id,workspace_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_v2_youtube_metrics_date ON v2_youtube_channel_metrics(workspace_id,channel_id,snapshot_date DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_youtube_settings_channel BEFORE INSERT ON v2_youtube_channel_settings
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_channels c WHERE c.id=NEW.channel_id AND c.workspace_id=NEW.workspace_id AND c.platform='youtube') THEN RAISE(ABORT,'YouTube channel in same workspace required') END; END;
CREATE TRIGGER IF NOT EXISTS trg_v2_youtube_metrics_channel BEFORE INSERT ON v2_youtube_channel_metrics
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_channels c WHERE c.id=NEW.channel_id AND c.workspace_id=NEW.workspace_id AND c.platform='youtube') THEN RAISE(ABORT,'YouTube channel in same workspace required') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped YouTube channel settings, visibility, audience/kids controls, comments, upload schedule, human/content approval and source verification flags, manually recorded analytics snapshots, channel-platform triggers, manager permissions, audit, UI and tests; migration 0038. No YouTube OAuth, upload or live analytics API.',updated_at=CURRENT_TIMESTAMP WHERE module_key='youtube_channel_manager';
