PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_web_analytics_sites (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 site_name TEXT NOT NULL CHECK(length(site_name)>0 AND length(site_name)<=160),
 domain TEXT NOT NULL,
 site_key TEXT NOT NULL UNIQUE,
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,domain)
);
CREATE TABLE IF NOT EXISTS v2_web_analytics_events (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 site_id TEXT NOT NULL REFERENCES v2_web_analytics_sites(id) ON DELETE CASCADE,
 event_date TEXT NOT NULL,
 page_path TEXT NOT NULL,
 referrer_host TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_web_analytics_site_date ON v2_web_analytics_events(workspace_id,site_id,event_date);
CREATE INDEX IF NOT EXISTS idx_v2_web_analytics_site_path ON v2_web_analytics_events(workspace_id,site_id,page_path,event_date);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped website registration and site keys, first-party pageview collection with origin-domain validation, aggregate daily/path reporting and top referrer hosts; no IP/cookie/user identifiers stored; snippet, UI and automated API tests; migration 0071.',updated_at=CURRENT_TIMESTAMP WHERE module_key='website_analytics';
