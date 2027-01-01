PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_expenses (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 expense_number TEXT NOT NULL, category TEXT NOT NULL, vendor_name TEXT NOT NULL DEFAULT '',
 description TEXT NOT NULL, amount REAL NOT NULL CHECK(amount>0), tax_amount REAL NOT NULL DEFAULT 0 CHECK(tax_amount>=0),
 total_amount REAL NOT NULL CHECK(total_amount>0), currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 incurred_date TEXT NOT NULL, due_date TEXT, receipt_reference TEXT NOT NULL DEFAULT '', payment_method TEXT NOT NULL DEFAULT '',
 payment_reference TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','approved','rejected','paid','void')),
 created_by TEXT NOT NULL REFERENCES v2_users(id), approved_by TEXT REFERENCES v2_users(id), paid_by TEXT REFERENCES v2_users(id),
 verified_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,expense_number)
);
CREATE INDEX IF NOT EXISTS idx_v2_expenses_workspace_status ON v2_expenses(workspace_id,status,incurred_date DESC);
CREATE INDEX IF NOT EXISTS idx_v2_expenses_category ON v2_expenses(workspace_id,category,incurred_date DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped expense capture, tax and total, receipt references, submit/approve/reject/paid/void lifecycle, payment reference required for paid status, currency-separated summaries, role checks, audit, UI and tests; migration 0032. No bank integration or automatic payment.',updated_at=CURRENT_TIMESTAMP WHERE module_key='expense_manager';
