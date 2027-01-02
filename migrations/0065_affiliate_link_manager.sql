PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_affiliate_links (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 code TEXT NOT NULL UNIQUE,
 title TEXT NOT NULL CHECK(length(title)>0 AND length(title)<=180),
 destination_url TEXT NOT NULL,
 platform TEXT NOT NULL DEFAULT '',
 commission_type TEXT NOT NULL DEFAULT 'percent' CHECK(commission_type IN ('percent','fixed')),
 commission_value REAL NOT NULL DEFAULT 0 CHECK(commission_value>=0),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 clicks INTEGER NOT NULL DEFAULT 0 CHECK(clicks>=0),
 last_clicked_at TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_affiliate_links_workspace ON v2_affiliate_links(workspace_id,active,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped affiliate link creation and management, HTTPS destination validation, public short-code redirect with click count only, enable/disable controls, commission metadata, audit events, UI and automated API tests; migration 0065. No conversion or payout is inferred from clicks.',updated_at=CURRENT_TIMESTAMP WHERE module_key='affiliate_link_manager';
