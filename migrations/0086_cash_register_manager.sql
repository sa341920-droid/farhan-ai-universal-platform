PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_cash_register_shifts (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 register_name TEXT NOT NULL CHECK(length(register_name)>0 AND length(register_name)<=120),
 opening_cash REAL NOT NULL CHECK(opening_cash>=0),
 closing_cash REAL,
 expected_cash REAL,
 cash_difference REAL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),
 opened_by TEXT NOT NULL REFERENCES v2_users(id),
 closed_by TEXT REFERENCES v2_users(id),
 opened_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 closed_at TEXT,
 CHECK(closing_cash IS NULL OR closing_cash>=0)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_cash_register_one_open ON v2_cash_register_shifts(workspace_id,register_name) WHERE status='open';
CREATE INDEX IF NOT EXISTS idx_v2_cash_register_shifts_workspace ON v2_cash_register_shifts(workspace_id,opened_at DESC);
CREATE TABLE IF NOT EXISTS v2_cash_register_entries (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 shift_id TEXT NOT NULL REFERENCES v2_cash_register_shifts(id) ON DELETE CASCADE,
 entry_type TEXT NOT NULL CHECK(entry_type IN ('sale','cash_in','cash_out','refund')),
 amount REAL NOT NULL CHECK(amount>0),
 reference TEXT NOT NULL DEFAULT '',
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_cash_register_entries_shift ON v2_cash_register_entries(workspace_id,shift_id,created_at);
CREATE TRIGGER IF NOT EXISTS trg_v2_cash_register_entry_open BEFORE INSERT ON v2_cash_register_entries BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_cash_register_shifts s WHERE s.id=NEW.shift_id AND s.workspace_id=NEW.workspace_id AND s.status='open') THEN RAISE(ABORT,'cash register shift is closed or outside workspace') END;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped cash register shifts with opening/closing counts, sale/cash-in/cash-out/refund entries, expected cash and over/short difference, one open shift per register, role checks, database trigger, UI and automated tests; migration 0086. Cash entries are manual and not automatically imported from orders.',updated_at=CURRENT_TIMESTAMP WHERE module_key='cash_register_manager';
