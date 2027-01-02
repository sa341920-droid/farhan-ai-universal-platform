PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_influencer_discovery (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 creator_name TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('youtube','instagram','tiktok','facebook','linkedin','x','pinterest','other')),
 handle TEXT NOT NULL,
 niche TEXT NOT NULL DEFAULT '',
 audience_size INTEGER CHECK(audience_size IS NULL OR audience_size>=0),
 average_views INTEGER CHECK(average_views IS NULL OR average_views>=0),
 engagement_rate REAL CHECK(engagement_rate IS NULL OR (engagement_rate>=0 AND engagement_rate<=100)),
 location TEXT NOT NULL DEFAULT '',
 source_url TEXT NOT NULL,
 contact_method TEXT NOT NULL DEFAULT '',
 observed_date TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'shortlisted' CHECK(status IN ('shortlisted','contacted','negotiating','partnered','rejected')),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_influencer_discovery_workspace_status ON v2_influencer_discovery(workspace_id,status,observed_date DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='MANUAL_SOURCE_CREATOR_DIRECTORY',test_evidence='Workspace-scoped influencer/creator directory tracks platform, handle, niche, observed audience/views/engagement, location, source URL, contact method and outreach status. Metrics are manually sourced; no platform scraping or live creator discovery claimed. UI public/influencer-discovery.html; API functions/api/v2/influencer-discovery.js; tests scripts/test-influencer-discovery.mjs; migration 0156.',updated_at=CURRENT_TIMESTAMP WHERE module_key='influencer_discovery';
