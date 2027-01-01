PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_affiliate_campaigns (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 campaign_name TEXT NOT NULL CHECK(length(campaign_name) BETWEEN 1 AND 160),
 platform TEXT NOT NULL DEFAULT 'other' CHECK(length(platform)<=40),
 tracking_code TEXT NOT NULL,
 destination_url TEXT,
 commission_rate REAL NOT NULL DEFAULT 0 CHECK(commission_rate>=0 AND commission_rate<=100),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','paused','archived')),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,tracking_code)
);
CREATE TABLE IF NOT EXISTS v2_affiliate_conversions (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 campaign_id TEXT NOT NULL,
 external_reference TEXT,
 conversion_amount REAL NOT NULL CHECK(conversion_amount>=0),
 commission_amount REAL NOT NULL CHECK(commission_amount>=0),
 currency TEXT NOT NULL CHECK(length(currency)=3),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','paid')),
 converted_at TEXT NOT NULL,
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(campaign_id,workspace_id) REFERENCES v2_affiliate_campaigns(id,workspace_id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_affiliate_campaign_workspace_id ON v2_affiliate_campaigns(id,workspace_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_affiliate_conversion_external_ref ON v2_affiliate_conversions(workspace_id,external_reference) WHERE external_reference IS NOT NULL AND external_reference<>'';
CREATE INDEX IF NOT EXISTS idx_v2_affiliate_campaigns_status ON v2_affiliate_campaigns(workspace_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_affiliate_conversions_status ON v2_affiliate_conversions(workspace_id,status,converted_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped affiliate campaign and conversion register; pending/approved/rejected/paid states, deduplication and manual verification; scripts/test-affiliate-conversions.mjs; migration 0018; no external affiliate network connected',updated_at=CURRENT_TIMESTAMP WHERE module_key='affiliate_conversion_tracker';
