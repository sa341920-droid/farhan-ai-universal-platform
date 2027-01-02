PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_trend_radar (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 trend_title TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('youtube','instagram','tiktok','facebook','linkedin','x','pinterest','website','other')),
 niche TEXT NOT NULL DEFAULT '',
 signal TEXT NOT NULL,
 observed_date TEXT NOT NULL,
 relevance_score INTEGER NOT NULL DEFAULT 3 CHECK(relevance_score BETWEEN 1 AND 5),
 source_url TEXT NOT NULL,
 notes TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'watch' CHECK(status IN ('watch','active','expired')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_trend_radar_workspace_date ON v2_trend_radar(workspace_id,observed_date DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='MANUAL_SOURCE_TREND_TRACKING',test_evidence='Workspace-scoped trend radar stores platform/niche trend observations, signal, observed date, relevance score, evidence URL, notes and watch/active/expired status. No automatic trend scraping or live trend API claimed. UI public/trend-radar.html; API functions/api/v2/trend-radar.js; tests scripts/test-trend-radar.mjs; migration 0154.',updated_at=CURRENT_TIMESTAMP WHERE module_key='trend_radar';
