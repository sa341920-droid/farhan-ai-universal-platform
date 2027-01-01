PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_suppliers (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 supplier_code TEXT,
 name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 160),
 business_name TEXT,
 contact_name TEXT,
 email TEXT,
 phone TEXT,
 address TEXT,
 city TEXT,
 country TEXT NOT NULL DEFAULT 'Pakistan',
 tax_id TEXT,
 payment_terms TEXT NOT NULL DEFAULT '',
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,supplier_code)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_suppliers_email_unique ON v2_suppliers(workspace_id,email) WHERE email IS NOT NULL AND email<>'';
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_suppliers_tax_unique ON v2_suppliers(workspace_id,tax_id) WHERE tax_id IS NOT NULL AND tax_id<>'';
CREATE INDEX IF NOT EXISTS idx_v2_suppliers_name ON v2_suppliers(workspace_id,name,status);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped supplier directory with contact, tax, payment terms, currency, active/inactive status, CRUD API, manager permission, audit and scripts/test-suppliers.mjs; migration 0026. No external supplier integrations.',updated_at=CURRENT_TIMESTAMP WHERE module_key='supplier_manager';
