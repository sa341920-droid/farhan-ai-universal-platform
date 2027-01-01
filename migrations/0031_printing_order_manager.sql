PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_printing_orders (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 order_number TEXT NOT NULL, client_id TEXT REFERENCES v2_clients(id) ON DELETE RESTRICT,
 client_name TEXT NOT NULL, print_type TEXT NOT NULL, substrate TEXT NOT NULL DEFAULT '',
 size_label TEXT NOT NULL DEFAULT '', width REAL, height REAL, dimension_unit TEXT NOT NULL DEFAULT 'inch' CHECK(dimension_unit IN ('inch','cm','mm')),
 colors TEXT NOT NULL DEFAULT '', print_sides TEXT NOT NULL DEFAULT 'single' CHECK(print_sides IN ('single','double')),
 quantity REAL NOT NULL CHECK(quantity>0), artwork_reference TEXT NOT NULL DEFAULT '', proof_reference TEXT NOT NULL DEFAULT '',
 proof_status TEXT NOT NULL DEFAULT 'pending' CHECK(proof_status IN ('pending','approved','revision_requested','rejected')),
 production_status TEXT NOT NULL DEFAULT 'awaiting_proof' CHECK(production_status IN ('awaiting_proof','approved','printing','completed','cancelled')),
 due_date TEXT, price REAL NOT NULL DEFAULT 0 CHECK(price>=0), currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 notes TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,order_number)
);
CREATE INDEX IF NOT EXISTS idx_v2_printing_orders_status ON v2_printing_orders(workspace_id,production_status,due_date);
CREATE TRIGGER IF NOT EXISTS trg_v2_printing_client_workspace BEFORE INSERT ON v2_printing_orders WHEN NEW.client_id IS NOT NULL
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_clients c WHERE c.id=NEW.client_id AND c.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'client must belong to printing workspace') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped printing orders with substrate, dimensions, colors, sides, quantity, artwork/proof references, customer proof approval/revision/rejection, production lifecycle, client trigger, manager permission, UI, audit and scripts/test-printing-orders.mjs; migration 0031. No artwork file hosting or printer control.',updated_at=CURRENT_TIMESTAMP WHERE module_key='printing_order_manager';
