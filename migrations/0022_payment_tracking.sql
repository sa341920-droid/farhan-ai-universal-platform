PRAGMA foreign_keys = ON;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_invoices_id_workspace ON v2_invoices(id,workspace_id);
CREATE TABLE IF NOT EXISTS v2_invoice_payments (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 invoice_id TEXT NOT NULL,
 amount REAL NOT NULL CHECK(amount>0),
 currency TEXT NOT NULL CHECK(length(currency)=3),
 payment_method TEXT NOT NULL CHECK(length(payment_method) BETWEEN 1 AND 60),
 reference TEXT,
 received_date TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','rejected')),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 verified_by TEXT REFERENCES v2_users(id),
 verified_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(invoice_id,workspace_id) REFERENCES v2_invoices(id,workspace_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_v2_invoice_payments_invoice ON v2_invoice_payments(workspace_id,invoice_id,status,received_date DESC);
CREATE INDEX IF NOT EXISTS idx_v2_invoice_payments_status ON v2_invoice_payments(workspace_id,status,received_date DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped invoice payment records with pending/verified/rejected review, invoice currency/total caps and audit; scripts/test-payment-tracking.mjs; migration 0022; no payment gateway connection',updated_at=CURRENT_TIMESTAMP WHERE module_key='payment_tracking';
