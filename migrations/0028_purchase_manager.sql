PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_purchase_orders (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 order_number TEXT NOT NULL, supplier_id TEXT NOT NULL REFERENCES v2_suppliers(id) ON DELETE RESTRICT,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','ordered','partially_received','received','cancelled')),
 order_date TEXT NOT NULL, expected_date TEXT, currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 notes TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,order_number), UNIQUE(id,workspace_id)
);
CREATE TABLE IF NOT EXISTS v2_purchase_order_items (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 order_id TEXT NOT NULL, product_id TEXT REFERENCES v2_products(id) ON DELETE RESTRICT,
 description TEXT NOT NULL CHECK(length(description) BETWEEN 1 AND 500),
 quantity REAL NOT NULL CHECK(quantity>0), received_quantity REAL NOT NULL DEFAULT 0 CHECK(received_quantity>=0 AND received_quantity<=quantity),
 unit_cost REAL NOT NULL CHECK(unit_cost>=0), last_receipt_id TEXT, last_received_by TEXT REFERENCES v2_users(id),
 last_receipt_reference TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(order_id,workspace_id) REFERENCES v2_purchase_orders(id,workspace_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_v2_purchase_orders_supplier ON v2_purchase_orders(workspace_id,supplier_id,status,order_date DESC);
CREATE INDEX IF NOT EXISTS idx_v2_purchase_items_order ON v2_purchase_order_items(workspace_id,order_id);
CREATE TRIGGER IF NOT EXISTS trg_v2_purchase_supplier_workspace BEFORE INSERT ON v2_purchase_orders
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_suppliers s WHERE s.id=NEW.supplier_id AND s.workspace_id=NEW.workspace_id AND s.status='active') THEN RAISE(ABORT,'supplier must be active in purchase workspace') END; END;
CREATE TRIGGER IF NOT EXISTS trg_v2_purchase_item_workspace BEFORE INSERT ON v2_purchase_order_items
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_purchase_orders o WHERE o.id=NEW.order_id AND o.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'purchase order must belong to workspace') END;
 SELECT CASE WHEN NEW.product_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM v2_products p WHERE p.id=NEW.product_id AND p.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'product must belong to purchase workspace') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_purchase_receipt_validate BEFORE UPDATE OF received_quantity ON v2_purchase_order_items
BEGIN
 SELECT CASE WHEN NEW.received_quantity<OLD.received_quantity OR NEW.received_quantity>NEW.quantity THEN RAISE(ABORT,'received quantity must be monotonic and within ordered quantity') END;
 SELECT CASE WHEN NEW.received_quantity>OLD.received_quantity AND NOT EXISTS(SELECT 1 FROM v2_purchase_orders o WHERE o.id=NEW.order_id AND o.workspace_id=NEW.workspace_id AND o.status IN ('ordered','partially_received')) THEN RAISE(ABORT,'purchase order must be ordered before receiving') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_purchase_receipt_stock AFTER UPDATE OF received_quantity ON v2_purchase_order_items
WHEN NEW.product_id IS NOT NULL AND NEW.received_quantity>OLD.received_quantity
BEGIN
 UPDATE v2_products SET stock=stock+(NEW.received_quantity-OLD.received_quantity) WHERE id=NEW.product_id AND workspace_id=NEW.workspace_id;
 INSERT INTO v2_inventory_movements(id,user_id,workspace_id,product_id,movement_type,quantity,reference,notes)
 VALUES(NEW.last_receipt_id,NEW.last_received_by,NEW.workspace_id,NEW.product_id,'in',NEW.received_quantity-OLD.received_quantity,NEW.last_receipt_reference,'Purchase order receiving: '||NEW.order_id);
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped purchase orders, supplier/product validation, partial/full receiving, SQLite trigger updates stock and inventory movement atomically, manager permissions, audit, UI and scripts/test-purchases.mjs; migration 0028. No supplier payment or external procurement integration.',updated_at=CURRENT_TIMESTAMP WHERE module_key='purchase_manager';
