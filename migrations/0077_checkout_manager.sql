PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_store_orders (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 order_number TEXT NOT NULL,
 checkout_token TEXT NOT NULL,
 customer_name TEXT NOT NULL CHECK(length(customer_name) BETWEEN 2 AND 120),
 phone TEXT NOT NULL CHECK(length(phone) BETWEEN 7 AND 25),
 email TEXT NOT NULL DEFAULT '',
 address TEXT NOT NULL CHECK(length(address) BETWEEN 5 AND 500),
 payment_method TEXT NOT NULL CHECK(payment_method IN ('cod','bank_transfer','wallet')),
 payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK(payment_status IN ('unpaid','pending','paid')),
 payment_reference TEXT NOT NULL DEFAULT '',
 subtotal REAL NOT NULL CHECK(subtotal>=0),
 total REAL NOT NULL CHECK(total>=0),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','cancelled','fulfilled')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,order_number),
 UNIQUE(workspace_id,checkout_token)
);
CREATE TABLE IF NOT EXISTS v2_store_order_items (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 order_id TEXT NOT NULL REFERENCES v2_store_orders(id) ON DELETE CASCADE,
 product_id TEXT NOT NULL REFERENCES v2_products(id) ON DELETE RESTRICT,
 product_name TEXT NOT NULL,
 quantity INTEGER NOT NULL CHECK(quantity>0),
 unit_price REAL NOT NULL CHECK(unit_price>=0),
 line_total REAL NOT NULL CHECK(line_total>=0)
);
CREATE INDEX IF NOT EXISTS idx_v2_store_orders_workspace_status ON v2_store_orders(workspace_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_store_order_items_order ON v2_store_order_items(workspace_id,order_id);
CREATE TRIGGER IF NOT EXISTS trg_v2_store_order_item_stock BEFORE INSERT ON v2_store_order_items BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_store_orders o JOIN v2_products p ON p.workspace_id=o.workspace_id WHERE o.id=NEW.order_id AND o.workspace_id=NEW.workspace_id AND p.id=NEW.product_id AND p.store_visible=1 AND p.stock>=NEW.quantity) THEN RAISE(ABORT,'published product unavailable or stock insufficient') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_store_order_item_reserve AFTER INSERT ON v2_store_order_items BEGIN
 UPDATE v2_products SET stock=stock-NEW.quantity WHERE id=NEW.product_id AND workspace_id=NEW.workspace_id;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_store_order_cancel_restore AFTER UPDATE OF status ON v2_store_orders WHEN OLD.status<>'cancelled' AND NEW.status='cancelled' BEGIN
 UPDATE v2_products SET stock=stock+(SELECT COALESCE(SUM(i.quantity),0) FROM v2_store_order_items i WHERE i.order_id=NEW.id AND i.workspace_id=NEW.workspace_id) WHERE id IN (SELECT product_id FROM v2_store_order_items WHERE order_id=NEW.id AND workspace_id=NEW.workspace_id) AND workspace_id=NEW.workspace_id;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Public guest checkout for explicitly published products, server-side price/stock validation, atomic stock reservation and inventory movement logging, idempotent checkout tokens, manager order lifecycle, cancellation stock restoration and manual payment status/reference; migration 0077, public cart form, admin UI and API tests. No online payment processor.',updated_at=CURRENT_TIMESTAMP WHERE module_key='checkout_manager';
