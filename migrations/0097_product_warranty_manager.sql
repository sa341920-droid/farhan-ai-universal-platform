PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_product_warranties (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 product_id TEXT NOT NULL REFERENCES v2_products(id) ON DELETE RESTRICT,
 customer_name TEXT NOT NULL CHECK(length(customer_name)>=2 AND length(customer_name)<=160),
 customer_phone TEXT NOT NULL CHECK(length(customer_phone)>=7 AND length(customer_phone)<=25),
 serial_number TEXT NOT NULL DEFAULT '',
 order_reference TEXT NOT NULL DEFAULT '',
 purchase_date TEXT NOT NULL,
 warranty_days INTEGER NOT NULL CHECK(warranty_days BETWEEN 1 AND 3650),
 expires_at TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','expired','void')),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_product_warranty_serial ON v2_product_warranties(workspace_id,serial_number) WHERE serial_number<>'';
CREATE INDEX IF NOT EXISTS idx_v2_product_warranty_phone ON v2_product_warranties(workspace_id,customer_phone,purchase_date DESC);
CREATE TABLE IF NOT EXISTS v2_warranty_claims (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 warranty_id TEXT NOT NULL REFERENCES v2_product_warranties(id) ON DELETE CASCADE,
 issue TEXT NOT NULL CHECK(length(issue)>=5 AND length(issue)<=2000),
 status TEXT NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted','under_review','approved','rejected','resolved')),
 resolution TEXT NOT NULL DEFAULT '',
 reviewed_by TEXT REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_warranty_claims_workspace_status ON v2_warranty_claims(workspace_id,status,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_warranty_claim_scope BEFORE INSERT ON v2_warranty_claims BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_product_warranties w WHERE w.id=NEW.warranty_id AND w.workspace_id=NEW.workspace_id AND w.status='active' AND w.expires_at>=date('now')) THEN RAISE(ABORT,'warranty is inactive, expired or outside workspace') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped customer product warranties with serial, purchase date, duration and expiry; public claim submission requires matching store, serial and customer phone; manager claim review/resolution, scope trigger, UI and automated tests; migration 0097. No customer messaging.',updated_at=CURRENT_TIMESTAMP WHERE module_key='product_warranty_manager';
