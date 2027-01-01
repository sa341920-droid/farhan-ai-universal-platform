PRAGMA foreign_keys = ON;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_clients_id_workspace_referrals ON v2_clients(id,workspace_id);
CREATE TABLE IF NOT EXISTS v2_referrals (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 referral_code TEXT NOT NULL,
 referrer_client_id TEXT NOT NULL,
 referred_client_id TEXT,
 referred_name TEXT NOT NULL CHECK(length(referred_name) BETWEEN 1 AND 160),
 referred_email TEXT,
 referred_phone TEXT,
 source TEXT NOT NULL DEFAULT 'other',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','qualified','rewarded','rejected')),
 reward_amount REAL NOT NULL DEFAULT 0 CHECK(reward_amount>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(referrer_client_id,workspace_id) REFERENCES v2_clients(id,workspace_id) ON DELETE CASCADE,
 FOREIGN KEY(referred_client_id,workspace_id) REFERENCES v2_clients(id,workspace_id) ON DELETE CASCADE,
 UNIQUE(workspace_id,referral_code,id)
);
CREATE INDEX IF NOT EXISTS idx_v2_referrals_workspace_code ON v2_referrals(workspace_id,referral_code);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_referrals_workspace_email ON v2_referrals(workspace_id,referred_email) WHERE referred_email IS NOT NULL AND referred_email<>'';
CREATE INDEX IF NOT EXISTS idx_v2_referrals_workspace_status ON v2_referrals(workspace_id,status,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped referral code and referred-customer pipeline with duplicate email protection, status/reward register and manager permissions; scripts/test-referrals.mjs; migration 0019; no external referral network or automatic reward payout',updated_at=CURRENT_TIMESTAMP WHERE module_key='customer_referral_tracker';
