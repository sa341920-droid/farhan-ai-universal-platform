PRAGMA foreign_keys = ON;
-- Detailed, workspace-scoped financial records. Additive only; legacy ledger remains unchanged.
CREATE TABLE IF NOT EXISTS v2_financial_transactions (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 channel_id TEXT REFERENCES v2_channels(id) ON DELETE SET NULL,
 direction TEXT NOT NULL CHECK(direction IN ('income','expense')),
 source TEXT NOT NULL,
 counterparty TEXT,
 reference_code TEXT,
 description TEXT,
 gross_amount REAL NOT NULL CHECK(gross_amount>0),
 platform_fee REAL NOT NULL DEFAULT 0 CHECK(platform_fee>=0),
 processing_fee REAL NOT NULL DEFAULT 0 CHECK(processing_fee>=0),
 refunds REAL NOT NULL DEFAULT 0 CHECK(refunds>=0),
 taxes REAL NOT NULL DEFAULT 0 CHECK(taxes>=0),
 net_amount REAL NOT NULL CHECK(net_amount>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 exchange_rate REAL NOT NULL DEFAULT 1 CHECK(exchange_rate>0),
 payment_status TEXT NOT NULL DEFAULT 'pending' CHECK(payment_status IN ('estimated','pending','received','unpaid','paid','refunded','void')),
 payout_status TEXT NOT NULL DEFAULT 'not_applicable' CHECK(payout_status IN ('not_applicable','pending','paid','failed')),
 verified INTEGER NOT NULL DEFAULT 0 CHECK(verified IN (0,1)),
 transaction_date TEXT NOT NULL,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_finance_workspace_date ON v2_financial_transactions(workspace_id,transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_v2_finance_workspace_channel ON v2_financial_transactions(workspace_id,channel_id,transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_v2_finance_status ON v2_financial_transactions(workspace_id,direction,payment_status,verified);
