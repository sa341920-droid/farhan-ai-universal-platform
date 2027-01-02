PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_cash_movements (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 movement_date TEXT NOT NULL CHECK(length(movement_date)=10 AND movement_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
 movement_type TEXT NOT NULL CHECK(movement_type IN ('cash_in','cash_out')),
 category TEXT NOT NULL CHECK(length(category)>0 AND length(category)<=100),
 description TEXT NOT NULL DEFAULT '',
 amount REAL NOT NULL CHECK(amount>0),
 reference TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_cash_movements_day ON v2_cash_movements(workspace_id,movement_date,created_at);
CREATE TABLE IF NOT EXISTS v2_cash_closings (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 closing_date TEXT NOT NULL,
 opening_float REAL NOT NULL CHECK(opening_float>=0),
 cash_in REAL NOT NULL CHECK(cash_in>=0),
 cash_out REAL NOT NULL CHECK(cash_out>=0),
 expected_cash REAL NOT NULL,
 counted_cash REAL NOT NULL CHECK(counted_cash>=0),
 difference REAL NOT NULL,
 notes TEXT NOT NULL DEFAULT '',
 closed_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,closing_date)
);
CREATE INDEX IF NOT EXISTS idx_v2_cash_closings_workspace_date ON v2_cash_closings(workspace_id,closing_date DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped cash-in/cash-out book, opening float, daily expected vs counted cash reconciliation, variance and manager-only immutable close, closed-day movement lock, audit events, responsive UI and API tests; migration 0061. Cash entries are manually recorded and not bank/POS reconciled.',updated_at=CURRENT_TIMESTAMP WHERE module_key='daily_cash_closing';
