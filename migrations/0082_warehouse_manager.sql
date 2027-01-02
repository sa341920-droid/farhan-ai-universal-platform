PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_warehouses (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 name TEXT NOT NULL CHECK(length(name)>0 AND length(name)<=160),
 code TEXT NOT NULL CHECK(length(code)>0 AND length(code)<=30),
 address TEXT NOT NULL DEFAULT '',
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,code)
);
CREATE TABLE IF NOT EXISTS v2_warehouse_stock (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 warehouse_id TEXT NOT NULL REFERENCES v2_warehouses(id) ON DELETE CASCADE,
 product_id TEXT NOT NULL REFERENCES v2_products(id) ON DELETE RESTRICT,
 quantity REAL NOT NULL DEFAULT 0 CHECK(quantity>=0),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,warehouse_id,product_id)
);
INSERT OR IGNORE INTO v2_warehouses(id,workspace_id,name,code,created_by)
SELECT lower(hex(randomblob(16))),w.id,'Main Warehouse','MAIN',w.owner_user_id FROM v2_workspaces w;
INSERT OR IGNORE INTO v2_warehouse_stock(id,workspace_id,warehouse_id,product_id,quantity)
SELECT lower(hex(randomblob(16))),p.workspace_id,wh.id,p.id,p.stock FROM v2_products p JOIN v2_warehouses wh ON wh.workspace_id=p.workspace_id AND wh.code='MAIN' WHERE p.workspace_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_v2_warehouses_workspace_active ON v2_warehouses(workspace_id,active);
CREATE INDEX IF NOT EXISTS idx_v2_warehouse_stock_lookup ON v2_warehouse_stock(workspace_id,warehouse_id,product_id);
CREATE TABLE IF NOT EXISTS v2_stock_transfers (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 transfer_number TEXT NOT NULL,
 source_warehouse_id TEXT NOT NULL REFERENCES v2_warehouses(id),
 destination_warehouse_id TEXT NOT NULL REFERENCES v2_warehouses(id),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,transfer_number),
 CHECK(source_warehouse_id<>destination_warehouse_id)
);
CREATE TABLE IF NOT EXISTS v2_stock_transfer_items (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 transfer_id TEXT NOT NULL REFERENCES v2_stock_transfers(id) ON DELETE CASCADE,
 product_id TEXT NOT NULL REFERENCES v2_products(id) ON DELETE RESTRICT,
 quantity REAL NOT NULL CHECK(quantity>0),
 UNIQUE(transfer_id,product_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_stock_transfers_workspace ON v2_stock_transfers(workspace_id,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_warehouse_stock_workspace_insert BEFORE INSERT ON v2_warehouse_stock BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_warehouses w JOIN v2_products p ON p.workspace_id=w.workspace_id WHERE w.id=NEW.warehouse_id AND w.workspace_id=NEW.workspace_id AND w.active=1 AND p.id=NEW.product_id) THEN RAISE(ABORT,'warehouse stock must belong to same workspace') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_warehouse_stock_insert AFTER INSERT ON v2_warehouse_stock BEGIN
 UPDATE v2_products SET stock=stock+NEW.quantity WHERE id=NEW.product_id AND workspace_id=NEW.workspace_id;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_warehouse_stock_update AFTER UPDATE OF quantity ON v2_warehouse_stock BEGIN
 UPDATE v2_products SET stock=stock+(NEW.quantity-OLD.quantity) WHERE id=NEW.product_id AND workspace_id=NEW.workspace_id;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_warehouse_stock_delete AFTER DELETE ON v2_warehouse_stock BEGIN
 UPDATE v2_products SET stock=MAX(0,stock-OLD.quantity) WHERE id=OLD.product_id AND workspace_id=OLD.workspace_id;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_stock_transfer_item_validate BEFORE INSERT ON v2_stock_transfer_items BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_stock_transfers t JOIN v2_warehouses s ON s.id=t.source_warehouse_id AND s.workspace_id=t.workspace_id JOIN v2_warehouses d ON d.id=t.destination_warehouse_id AND d.workspace_id=t.workspace_id JOIN v2_products p ON p.id=NEW.product_id AND p.workspace_id=t.workspace_id WHERE t.id=NEW.transfer_id AND t.workspace_id=NEW.workspace_id AND s.active=1 AND d.active=1 AND s.id<>d.id) THEN RAISE(ABORT,'transfer must use active warehouses and same-workspace product') END;
 SELECT CASE WHEN COALESCE((SELECT quantity FROM v2_warehouse_stock WHERE workspace_id=NEW.workspace_id AND warehouse_id=(SELECT source_warehouse_id FROM v2_stock_transfers WHERE id=NEW.transfer_id) AND product_id=NEW.product_id),0)<NEW.quantity THEN RAISE(ABORT,'insufficient source warehouse stock') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_stock_transfer_item_move AFTER INSERT ON v2_stock_transfer_items BEGIN
 UPDATE v2_warehouse_stock SET quantity=quantity-NEW.quantity,updated_at=CURRENT_TIMESTAMP WHERE workspace_id=NEW.workspace_id AND warehouse_id=(SELECT source_warehouse_id FROM v2_stock_transfers WHERE id=NEW.transfer_id) AND product_id=NEW.product_id;
 INSERT INTO v2_warehouse_stock(id,workspace_id,warehouse_id,product_id,quantity) VALUES(lower(hex(randomblob(16))),NEW.workspace_id,(SELECT destination_warehouse_id FROM v2_stock_transfers WHERE id=NEW.transfer_id),NEW.product_id,NEW.quantity)
 ON CONFLICT(workspace_id,warehouse_id,product_id) DO UPDATE SET quantity=quantity+excluded.quantity,updated_at=CURRENT_TIMESTAMP;
END;
DROP TRIGGER IF EXISTS trg_v2_store_order_item_stock;
DROP TRIGGER IF EXISTS trg_v2_store_order_item_reserve;
DROP TRIGGER IF EXISTS trg_v2_store_order_cancel_restore;
CREATE TRIGGER IF NOT EXISTS trg_v2_store_order_item_stock BEFORE INSERT ON v2_store_order_items BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_store_orders o JOIN v2_products p ON p.workspace_id=o.workspace_id JOIN v2_warehouses w ON w.workspace_id=o.workspace_id AND w.code='MAIN' AND w.active=1 JOIN v2_warehouse_stock s ON s.workspace_id=o.workspace_id AND s.warehouse_id=w.id AND s.product_id=p.id WHERE o.id=NEW.order_id AND o.workspace_id=NEW.workspace_id AND p.id=NEW.product_id AND p.store_visible=1 AND s.quantity>=NEW.quantity) THEN RAISE(ABORT,'published product unavailable or main warehouse stock insufficient') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_store_order_item_reserve AFTER INSERT ON v2_store_order_items BEGIN
 UPDATE v2_warehouse_stock SET quantity=quantity-NEW.quantity,updated_at=CURRENT_TIMESTAMP WHERE workspace_id=NEW.workspace_id AND product_id=NEW.product_id AND warehouse_id=(SELECT id FROM v2_warehouses WHERE workspace_id=NEW.workspace_id AND code='MAIN' AND active=1);
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_store_order_cancel_restore AFTER UPDATE OF status ON v2_store_orders WHEN OLD.status<>'cancelled' AND NEW.status='cancelled' BEGIN
 INSERT INTO v2_warehouse_stock(id,workspace_id,warehouse_id,product_id,quantity)
 SELECT lower(hex(randomblob(16))),NEW.workspace_id,w.id,i.product_id,SUM(i.quantity)
 FROM v2_store_order_items i JOIN v2_warehouses w ON w.workspace_id=NEW.workspace_id AND w.code='MAIN' AND w.active=1
 WHERE i.order_id=NEW.id AND i.workspace_id=NEW.workspace_id GROUP BY w.id,i.product_id
 ON CONFLICT(workspace_id,warehouse_id,product_id) DO UPDATE SET quantity=quantity+excluded.quantity,updated_at=CURRENT_TIMESTAMP;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_purchase_receipt_to_main AFTER UPDATE OF received_quantity ON v2_purchase_order_items WHEN NEW.product_id IS NOT NULL AND NEW.received_quantity>OLD.received_quantity BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_warehouses WHERE workspace_id=NEW.workspace_id AND code='MAIN' AND active=1) THEN RAISE(ABORT,'active main warehouse required for purchase receipt') END;
 INSERT INTO v2_warehouse_stock(id,workspace_id,warehouse_id,product_id,quantity)
 SELECT lower(hex(randomblob(16))),NEW.workspace_id,w.id,NEW.product_id,NEW.received_quantity-OLD.received_quantity FROM v2_warehouses w WHERE w.workspace_id=NEW.workspace_id AND w.code='MAIN' AND w.active=1
 ON CONFLICT(workspace_id,warehouse_id,product_id) DO UPDATE SET quantity=quantity+excluded.quantity,updated_at=CURRENT_TIMESTAMP;
 INSERT INTO v2_inventory_movements(id,user_id,workspace_id,product_id,movement_type,quantity,reference,notes)
 SELECT lower(hex(randomblob(16))),NEW.last_received_by,NEW.workspace_id,NEW.product_id,'in',NEW.received_quantity-OLD.received_quantity,NEW.last_receipt_reference,'Purchase receipt to MAIN warehouse';
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Multi-warehouse stock ledger with default warehouse backfill, workspace-scoped warehouse creation, stock adjustment, atomic inter-warehouse transfers, source-stock checks and triggers keeping global product stock synchronized; inventory movement logs, UI and API tests; migration 0082.',updated_at=CURRENT_TIMESTAMP WHERE module_key='warehouse_manager';
