PRAGMA foreign_keys = ON;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_clients_id_workspace ON v2_clients(id,workspace_id);
CREATE TABLE IF NOT EXISTS v2_loyalty_accounts (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 client_id TEXT NOT NULL,
 points_balance INTEGER NOT NULL DEFAULT 0 CHECK(points_balance>=0),
 last_transaction_id TEXT,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended','closed')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(client_id,workspace_id) REFERENCES v2_clients(id,workspace_id) ON DELETE CASCADE,
 UNIQUE(workspace_id,client_id),
 UNIQUE(id,workspace_id)
);
CREATE TABLE IF NOT EXISTS v2_loyalty_transactions (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 account_id TEXT NOT NULL,
 transaction_type TEXT NOT NULL CHECK(transaction_type IN ('award','redeem')),
 points INTEGER NOT NULL CHECK(points>0),
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 1 AND 240),
 reference TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(account_id,workspace_id) REFERENCES v2_loyalty_accounts(id,workspace_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_v2_loyalty_accounts_workspace_balance ON v2_loyalty_accounts(workspace_id,status,points_balance DESC);
CREATE INDEX IF NOT EXISTS idx_v2_loyalty_transactions_account ON v2_loyalty_transactions(workspace_id,account_id,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped loyalty accounts, integer point awards/redemptions with atomic balance update and immutable transaction ledger; scripts/test-loyalty.mjs; migration 0019; no external POS automation or points-to-cash redemption',updated_at=CURRENT_TIMESTAMP WHERE module_key='customer_loyalty_program';
