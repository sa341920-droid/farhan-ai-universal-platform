PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_order_deliveries (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 order_id TEXT NOT NULL REFERENCES v2_orders(id) ON DELETE CASCADE,
 tracking_code TEXT NOT NULL UNIQUE,
 carrier TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','picked_up','in_transit','out_for_delivery','delivered','failed','returned','cancelled')),
 expected_delivery TEXT,
 shipped_at TEXT,
 delivered_at TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 updated_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,order_id)
);
CREATE TABLE IF NOT EXISTS v2_delivery_events (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 delivery_id TEXT NOT NULL REFERENCES v2_order_deliveries(id) ON DELETE CASCADE,
 status TEXT NOT NULL CHECK(status IN ('pending','picked_up','in_transit','out_for_delivery','delivered','failed','returned')),
 location TEXT NOT NULL DEFAULT '',
 note TEXT NOT NULL DEFAULT '',
 event_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 created_by TEXT NOT NULL REFERENCES v2_users(id)
);
CREATE INDEX IF NOT EXISTS idx_v2_delivery_workspace_status ON v2_order_deliveries(workspace_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_delivery_events_order ON v2_delivery_events(workspace_id,delivery_id,event_at);
CREATE TRIGGER IF NOT EXISTS trg_v2_delivery_event_workspace BEFORE INSERT ON v2_delivery_events BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_order_deliveries d WHERE d.id=NEW.delivery_id AND d.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'delivery event must belong to same workspace') END; END;
CREATE TRIGGER IF NOT EXISTS trg_v2_delivery_event_status_match BEFORE INSERT ON v2_delivery_events BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_order_deliveries d WHERE d.id=NEW.delivery_id AND d.workspace_id=NEW.workspace_id AND d.status=NEW.status) THEN RAISE(ABORT,'delivery event must match current delivery status') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped order delivery records, unique unguessable tracking codes, carrier and expected date, status lifecycle and event history, public privacy-limited tracking lookup, workspace order validation, audit events, UI and automated API tests; migration 0067. No courier API integration.',updated_at=CURRENT_TIMESTAMP WHERE module_key='delivery_tracking';
