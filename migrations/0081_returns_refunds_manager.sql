PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_store_returns (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 order_id TEXT NOT NULL REFERENCES v2_store_orders(id) ON DELETE RESTRICT,
 return_number TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(reason)>=10 AND length(reason)<=1000),
 status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','approved','rejected','refunded')),
 refund_amount REAL NOT NULL DEFAULT 0 CHECK(refund_amount>=0),
 restocked INTEGER NOT NULL DEFAULT 0 CHECK(restocked IN (0,1)),
 restocked_at TEXT,
 refund_method TEXT NOT NULL DEFAULT '',
 refund_reference TEXT NOT NULL DEFAULT '',
 manager_notes TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,order_id),
 UNIQUE(workspace_id,return_number)
);
CREATE INDEX IF NOT EXISTS idx_v2_store_returns_workspace_status ON v2_store_returns(workspace_id,status,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_store_return_order_workspace BEFORE INSERT ON v2_store_returns BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_store_orders o WHERE o.id=NEW.order_id AND o.workspace_id=NEW.workspace_id AND o.status IN ('confirmed','fulfilled')) THEN RAISE(ABORT,'return order must be confirmed or fulfilled in workspace') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Public return request verified by order number and phone, workspace-scoped manager approval/rejection, optional stock restocking with inventory movement logs, manual refund recording for paid orders, unique return per order and audit events; migration 0081, public form, admin UI and automated tests. No payment refund is transmitted.',updated_at=CURRENT_TIMESTAMP WHERE module_key='returns_refunds_manager';
