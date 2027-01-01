PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_payment_accounts (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 account_name TEXT NOT NULL, provider TEXT NOT NULL DEFAULT '', account_type TEXT NOT NULL CHECK(account_type IN ('bank','mobile_wallet','cash','card','other')),
 account_holder TEXT NOT NULL DEFAULT '', account_last4 TEXT NOT NULL DEFAULT '' CHECK(account_last4='' OR length(account_last4)=4),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3), opening_balance REAL NOT NULL DEFAULT 0 CHECK(opening_balance>=0),
 is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)), notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_payment_accounts_workspace ON v2_payment_accounts(workspace_id,is_active,account_name);
CREATE TABLE IF NOT EXISTS v2_payment_account_transactions (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 account_id TEXT NOT NULL REFERENCES v2_payment_accounts(id) ON DELETE RESTRICT,
 direction TEXT NOT NULL CHECK(direction IN ('credit','debit')), amount REAL NOT NULL CHECK(amount>0),
 currency TEXT NOT NULL CHECK(length(currency)=3), transaction_date TEXT NOT NULL,
 reference_code TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','rejected')),
 created_by TEXT NOT NULL REFERENCES v2_users(id), reviewed_by TEXT REFERENCES v2_users(id),
 reviewed_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(account_id,workspace_id) REFERENCES v2_payment_accounts(id,workspace_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_payment_accounts_id_workspace ON v2_payment_accounts(id,workspace_id);
CREATE INDEX IF NOT EXISTS idx_v2_payment_txn_account ON v2_payment_account_transactions(workspace_id,account_id,status,transaction_date DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_payment_txn_workspace BEFORE INSERT ON v2_payment_account_transactions
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_payment_accounts a WHERE a.id=NEW.account_id AND a.workspace_id=NEW.workspace_id AND a.currency=NEW.currency AND a.is_active=1) THEN RAISE(ABORT,'active account in same workspace and currency required') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped bank/mobile-wallet/cash/card accounts, stores last four only, manual credit/debit records, pending/verified/rejected review, verified-only balances and overdraft guard, role permissions, audit, UI and scripts/test-payment-accounts.mjs; migration 0034. No bank API or money transfer.',updated_at=CURRENT_TIMESTAMP WHERE module_key='bank_and_wallet_accounts';
