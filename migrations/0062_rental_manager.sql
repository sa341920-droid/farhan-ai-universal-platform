PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_rental_assets (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 product_id TEXT NOT NULL REFERENCES v2_products(id) ON DELETE RESTRICT,
 asset_name TEXT NOT NULL CHECK(length(asset_name)>0 AND length(asset_name)<=180),
 quantity INTEGER NOT NULL CHECK(quantity>0),
 daily_rate REAL NOT NULL CHECK(daily_rate>=0),
 deposit_amount REAL NOT NULL DEFAULT 0 CHECK(deposit_amount>=0),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,product_id,asset_name)
);
CREATE TABLE IF NOT EXISTS v2_rentals (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 asset_id TEXT NOT NULL REFERENCES v2_rental_assets(id) ON DELETE RESTRICT,
 customer_id TEXT NOT NULL REFERENCES v2_customers(id) ON DELETE RESTRICT,
 quantity INTEGER NOT NULL CHECK(quantity>0),
 start_date TEXT NOT NULL,
 due_date TEXT NOT NULL,
 daily_rate REAL NOT NULL CHECK(daily_rate>=0),
 deposit_amount REAL NOT NULL CHECK(deposit_amount>=0),
 status TEXT NOT NULL DEFAULT 'booked' CHECK(status IN ('booked','active','returned','cancelled')),
 returned_at TEXT,
 damage_fee REAL NOT NULL DEFAULT 0 CHECK(damage_fee>=0),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 updated_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(due_date>=start_date)
);
CREATE INDEX IF NOT EXISTS idx_v2_rental_assets_workspace ON v2_rental_assets(workspace_id,active);
CREATE INDEX IF NOT EXISTS idx_v2_rentals_workspace_dates ON v2_rentals(workspace_id,start_date,due_date,status);
CREATE TRIGGER IF NOT EXISTS trg_v2_rentals_capacity_insert BEFORE INSERT ON v2_rentals WHEN NEW.status IN ('booked','active') BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_rental_assets a WHERE a.id=NEW.asset_id AND a.workspace_id=NEW.workspace_id AND a.active=1) THEN RAISE(ABORT,'rental asset is not active in workspace') END;
 SELECT CASE WHEN COALESCE((SELECT SUM(r.quantity) FROM v2_rentals r WHERE r.workspace_id=NEW.workspace_id AND r.asset_id=NEW.asset_id AND r.status IN ('booked','active') AND r.start_date<=NEW.due_date AND r.due_date>=NEW.start_date),0)+NEW.quantity>(SELECT quantity FROM v2_rental_assets WHERE id=NEW.asset_id AND workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'rental asset capacity exceeded for selected dates') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_customers c WHERE c.id=NEW.customer_id AND c.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'customer must belong to rental workspace') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_rentals_capacity_update BEFORE UPDATE OF asset_id,customer_id,quantity,start_date,due_date,status,workspace_id ON v2_rentals WHEN NEW.status IN ('booked','active') BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_rental_assets a WHERE a.id=NEW.asset_id AND a.workspace_id=NEW.workspace_id AND a.active=1) THEN RAISE(ABORT,'rental asset is not active in workspace') END;
 SELECT CASE WHEN COALESCE((SELECT SUM(r.quantity) FROM v2_rentals r WHERE r.workspace_id=NEW.workspace_id AND r.asset_id=NEW.asset_id AND r.status IN ('booked','active') AND r.id<>NEW.id AND r.start_date<=NEW.due_date AND r.due_date>=NEW.start_date),0)+NEW.quantity>(SELECT quantity FROM v2_rental_assets WHERE id=NEW.asset_id AND workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'rental asset capacity exceeded for selected dates') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_customers c WHERE c.id=NEW.customer_id AND c.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'customer must belong to rental workspace') END;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped rental asset register, date-range booking, customer ownership checks, overlap capacity triggers, booking/active/returned/cancelled lifecycle, deposit and damage fee tracking, manager-only asset and status management, audit events, UI and automated API tests; migration 0062. No payment collection or messaging integrations.',updated_at=CURRENT_TIMESTAMP WHERE module_key='rental_manager';
