PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_ad_campaigns (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 campaign_name TEXT NOT NULL CHECK(length(campaign_name) BETWEEN 1 AND 160),
 platform TEXT NOT NULL DEFAULT 'other' CHECK(length(platform)<=40),
 objective TEXT NOT NULL DEFAULT 'awareness' CHECK(objective IN ('awareness','traffic','engagement','leads','sales','app_installs','other')),
 audience TEXT NOT NULL DEFAULT '',
 budget REAL NOT NULL DEFAULT 0 CHECK(budget>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 start_date TEXT NOT NULL,
 end_date TEXT,
 status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','active','paused','completed','cancelled')),
 external_campaign_id TEXT,
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_ad_spend_entries (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 campaign_id TEXT NOT NULL,
 spend_amount REAL NOT NULL CHECK(spend_amount>=0),
 currency TEXT NOT NULL CHECK(length(currency)=3),
 spend_date TEXT NOT NULL,
 reference TEXT,
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(campaign_id,workspace_id) REFERENCES v2_ad_campaigns(id,workspace_id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_ad_campaign_id_workspace ON v2_ad_campaigns(id,workspace_id);
CREATE INDEX IF NOT EXISTS idx_v2_ad_campaign_workspace_status ON v2_ad_campaigns(workspace_id,status,start_date DESC);
CREATE INDEX IF NOT EXISTS idx_v2_ad_spend_campaign_date ON v2_ad_spend_entries(workspace_id,campaign_id,spend_date DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped campaign planning, budget and manual spend ledger, objective/status lifecycle and workspace-safe campaign FK; scripts/test-ad-campaigns.mjs; migration 0024; no ads are purchased or published externally',updated_at=CURRENT_TIMESTAMP WHERE module_key='advertising_campaign_manager';
