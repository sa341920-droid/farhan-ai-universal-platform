PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_bank_reconciliation_sessions (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 account_label TEXT NOT NULL CHECK(length(account_label)>0 AND length(account_label)<=160),
 currency TEXT NOT NULL CHECK(length(currency)=3),
 period_from TEXT NOT NULL,
 period_to TEXT NOT NULL,
 opening_balance REAL NOT NULL,
 closing_balance REAL NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','reconciled')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 reconciled_by TEXT REFERENCES v2_users(id),
 reconciled_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(period_from<=period_to)
);
CREATE TABLE IF NOT EXISTS v2_bank_statement_lines (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 session_id TEXT NOT NULL REFERENCES v2_bank_reconciliation_sessions(id) ON DELETE CASCADE,
 line_number INTEGER NOT NULL CHECK(line_number>0),
 transaction_date TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 reference TEXT NOT NULL DEFAULT '',
 direction TEXT NOT NULL CHECK(direction IN ('income','expense')),
 amount REAL NOT NULL CHECK(amount>0),
 ledger_transaction_id TEXT REFERENCES v2_financial_transactions(id),
 matched_at TEXT,
 UNIQUE(session_id,line_number)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_bank_recon_ledger_match ON v2_bank_statement_lines(workspace_id,ledger_transaction_id) WHERE ledger_transaction_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_v2_bank_recon_lines_session ON v2_bank_statement_lines(workspace_id,session_id,transaction_date);
CREATE INDEX IF NOT EXISTS idx_v2_bank_recon_sessions_workspace ON v2_bank_reconciliation_sessions(workspace_id,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_bank_recon_line_session_workspace BEFORE INSERT ON v2_bank_statement_lines BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_bank_reconciliation_sessions s WHERE s.id=NEW.session_id AND s.workspace_id=NEW.workspace_id AND s.status='draft' AND NEW.transaction_date BETWEEN s.period_from AND s.period_to) THEN RAISE(ABORT,'statement line must belong to a draft session and its date range') END; END;
CREATE TRIGGER IF NOT EXISTS trg_v2_bank_recon_match_validate BEFORE UPDATE OF ledger_transaction_id ON v2_bank_statement_lines WHEN NEW.ledger_transaction_id IS NOT NULL BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_bank_reconciliation_sessions s JOIN v2_financial_transactions f ON f.id=NEW.ledger_transaction_id AND f.workspace_id=NEW.workspace_id WHERE s.id=NEW.session_id AND s.workspace_id=NEW.workspace_id AND s.status='draft' AND f.direction=NEW.direction AND f.currency=s.currency AND ABS(f.net_amount-NEW.amount)<=0.01 AND f.transaction_date=NEW.transaction_date) THEN RAISE(ABORT,'ledger transaction does not match statement line and workspace') END;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped manual bank statement import, date/currency/direction/amount matching to finance transactions, verified flag update, duplicate match prevention, opening/closing balance calculation and reconcile lock; CSV UI, migration and automated tests. No bank API connection.',updated_at=CURRENT_TIMESTAMP WHERE module_key='bank_reconciliation';
