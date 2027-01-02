PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_stock_alert_rules (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 product_id TEXT NOT NULL REFERENCES v2_products(id) ON DELETE CASCADE,
 threshold REAL NOT NULL CHECK(threshold >= 0),
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,product_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_stock_alert_rules_workspace ON v2_stock_alert_rules(workspace_id,enabled);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped per-product low-stock thresholds, enabled/disabled rules, derived alert listing, manager/editor rule management, product ownership validation, audit events, responsive UI and API tests; migration 0058. No external notification delivery is enabled.',updated_at=CURRENT_TIMESTAMP WHERE module_key='stock_alerts';
