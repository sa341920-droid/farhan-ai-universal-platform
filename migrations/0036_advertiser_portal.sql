PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_advertisers (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 advertiser_name TEXT NOT NULL, company_name TEXT NOT NULL DEFAULT '', email TEXT NOT NULL,
 phone TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
 created_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,email), UNIQUE(id,workspace_id)
);
CREATE TABLE IF NOT EXISTS v2_advertiser_portal_tokens (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, advertiser_id TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE,
 expires_at TEXT NOT NULL, revoked_at TEXT, created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(advertiser_id,workspace_id) REFERENCES v2_advertisers(id,workspace_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS v2_advertiser_campaign_requests (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 advertiser_id TEXT NOT NULL, campaign_name TEXT NOT NULL, platform TEXT NOT NULL,
 objective TEXT NOT NULL CHECK(objective IN ('awareness','traffic','engagement','leads','sales','app_installs','other')),
 audience TEXT NOT NULL DEFAULT '', budget REAL NOT NULL CHECK(budget>=0), currency TEXT NOT NULL CHECK(length(currency)=3),
 start_date TEXT NOT NULL, end_date TEXT, creative_brief TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','cancelled')),
 review_notes TEXT NOT NULL DEFAULT '', campaign_id TEXT,
 reviewed_by TEXT REFERENCES v2_users(id), reviewed_at TEXT, submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(advertiser_id,workspace_id) REFERENCES v2_advertisers(id,workspace_id) ON DELETE CASCADE,
 FOREIGN KEY(campaign_id,workspace_id) REFERENCES v2_ad_campaigns(id,workspace_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_advertisers_workspace ON v2_advertisers(workspace_id,status,email);
CREATE INDEX IF NOT EXISTS idx_v2_advertiser_tokens ON v2_advertiser_portal_tokens(workspace_id,advertiser_id,expires_at);
CREATE INDEX IF NOT EXISTS idx_v2_advertiser_requests ON v2_advertiser_campaign_requests(workspace_id,status,submitted_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_advertiser_request_workspace BEFORE INSERT ON v2_advertiser_campaign_requests
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_advertisers a WHERE a.id=NEW.advertiser_id AND a.workspace_id=NEW.workspace_id AND a.status='active') THEN RAISE(ABORT,'active advertiser in workspace required') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Secure token-based advertiser portal with expiring/revocable hashed access tokens, campaign request submission, manager review and approval creates an internal ad campaign; workspace triggers, audit, admin/public UI and tests; migration 0036. No ad buying or external publishing.',updated_at=CURRENT_TIMESTAMP WHERE module_key='advertiser_portal';
