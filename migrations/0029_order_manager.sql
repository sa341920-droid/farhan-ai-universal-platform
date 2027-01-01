PRAGMA foreign_keys = ON;
ALTER TABLE v2_orders ADD COLUMN fulfillment_status TEXT NOT NULL DEFAULT 'draft' CHECK(fulfillment_status IN ('draft','confirmed','processing','packed','shipped','delivered','cancelled'));
ALTER TABLE v2_orders ADD COLUMN carrier TEXT;
ALTER TABLE v2_orders ADD COLUMN tracking_code TEXT;
ALTER TABLE v2_orders ADD COLUMN shipped_at TEXT;
ALTER TABLE v2_orders ADD COLUMN delivered_at TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_orders_id_workspace ON v2_orders(id,workspace_id);
CREATE INDEX IF NOT EXISTS idx_v2_orders_fulfillment ON v2_orders(workspace_id,fulfillment_status,created_at DESC);
CREATE TABLE IF NOT EXISTS v2_order_status_history (
 id TEXT PRIMARY KEY, order_id TEXT NOT NULL, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 from_status TEXT NOT NULL, to_status TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
 carrier TEXT, tracking_code TEXT, created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(order_id,workspace_id) REFERENCES v2_orders(id,workspace_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_v2_order_history ON v2_order_status_history(workspace_id,order_id,created_at);
CREATE TRIGGER IF NOT EXISTS trg_v2_order_history_workspace BEFORE INSERT ON v2_order_status_history
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_orders o WHERE o.id=NEW.order_id AND o.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'order must belong to active workspace') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped order fulfilment lifecycle on existing v2_orders, guarded status transitions, shipment carrier/tracking fields, immutable status history, manager-only API, UI, audit and scripts/test-order-management.mjs; migration 0029. No courier integration or automatic customer notifications.',updated_at=CURRENT_TIMESTAMP WHERE module_key='order_manager';
