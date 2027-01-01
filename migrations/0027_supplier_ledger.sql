PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_supplier_ledger_entries (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 supplier_id TEXT NOT NULL REFERENCES v2_suppliers(id) ON DELETE RESTRICT,
 entry_number TEXT NOT NULL,
 entry_type TEXT NOT NULL CHECK(entry_type IN ('bill','payment','credit_note','debit_adjustment','credit_adjustment')),
 amount REAL NOT NULL CHECK(amount>0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 transaction_date TEXT NOT NULL,
 reference_code TEXT,
 description TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','rejected')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 reviewed_by TEXT REFERENCES v2_users(id),
 reviewed_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,entry_number)
);
CREATE INDEX IF NOT EXISTS idx_v2_supplier_ledger_supplier_date ON v2_supplier_ledger_entries(workspace_id,supplier_id,transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_v2_supplier_ledger_status ON v2_supplier_ledger_entries(workspace_id,status,transaction_date DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_supplier_ledger_workspace_insert
BEFORE INSERT ON v2_supplier_ledger_entries
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_suppliers s WHERE s.id=NEW.supplier_id AND s.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'supplier must belong to active workspace') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped supplier payable ledger with supplier FK/workspace trigger, bill/payment/credit/adjustment entries, pending/verified/rejected review, verified-only currency balances, manager permission, audit and scripts/test-supplier-ledger.mjs; migration 0027. No bank/wallet live verification.',updated_at=CURRENT_TIMESTAMP WHERE module_key='supplier_ledger';
