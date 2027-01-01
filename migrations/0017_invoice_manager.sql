PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_invoices (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 invoice_number TEXT NOT NULL,
 client_id TEXT REFERENCES v2_clients(id) ON DELETE SET NULL,
 client_name TEXT NOT NULL,
 client_email TEXT,
 issue_date TEXT NOT NULL,
 due_date TEXT,
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 items_json TEXT NOT NULL CHECK(json_valid(items_json)),
 subtotal REAL NOT NULL CHECK(subtotal >= 0),
 discount REAL NOT NULL DEFAULT 0 CHECK(discount >= 0),
 tax REAL NOT NULL DEFAULT 0 CHECK(tax >= 0),
 total REAL NOT NULL CHECK(total >= 0),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','issued','void')),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,invoice_number)
);
CREATE INDEX IF NOT EXISTS idx_v2_invoices_workspace_date ON v2_invoices(workspace_id,issue_date DESC);
CREATE INDEX IF NOT EXISTS idx_v2_invoices_workspace_status ON v2_invoices(workspace_id,status,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',integration_status='BLOCKED',permission_status='IMPLEMENTED',test_evidence='Workspace-scoped invoice register, validated items and totals, draft/issued/void states; test-invoices.mjs and migration 0017; no payment collection or external delivery',updated_at=CURRENT_TIMESTAMP WHERE module_key='invoice_manager';
