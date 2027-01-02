PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_affiliate_payout_batches (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 campaign_id TEXT NOT NULL,
 period_from TEXT NOT NULL,
 period_to TEXT NOT NULL,
 currency TEXT NOT NULL CHECK(length(currency)=3),
 total_amount REAL NOT NULL CHECK(total_amount>=0),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','paid')),
 payment_reference TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 approved_by TEXT REFERENCES v2_users(id),
 paid_by TEXT REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(campaign_id,workspace_id) REFERENCES v2_affiliate_campaigns(id,workspace_id) ON DELETE RESTRICT,
 CHECK(period_from<=period_to),
 UNIQUE(id,workspace_id)
);
CREATE TABLE IF NOT EXISTS v2_affiliate_payout_items (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 batch_id TEXT NOT NULL,
 conversion_id TEXT NOT NULL,
 commission_amount REAL NOT NULL CHECK(commission_amount>=0),
 currency TEXT NOT NULL CHECK(length(currency)=3),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(batch_id,workspace_id) REFERENCES v2_affiliate_payout_batches(id,workspace_id) ON DELETE CASCADE,
 FOREIGN KEY(conversion_id,workspace_id) REFERENCES v2_affiliate_conversions(id,workspace_id) ON DELETE RESTRICT,
 UNIQUE(conversion_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_affiliate_conversions_workspace_id ON v2_affiliate_conversions(id,workspace_id);
CREATE INDEX IF NOT EXISTS idx_v2_affiliate_payout_batches_workspace ON v2_affiliate_payout_batches(workspace_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_affiliate_payout_items_batch ON v2_affiliate_payout_items(workspace_id,batch_id);
CREATE TRIGGER IF NOT EXISTS trg_v2_affiliate_payout_item_validate BEFORE INSERT ON v2_affiliate_payout_items BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_affiliate_conversions c JOIN v2_affiliate_payout_batches b ON b.id=NEW.batch_id AND b.workspace_id=NEW.workspace_id WHERE c.id=NEW.conversion_id AND c.workspace_id=NEW.workspace_id AND c.status='approved' AND c.currency=NEW.currency AND c.commission_amount=NEW.commission_amount AND b.currency=NEW.currency AND b.campaign_id=c.campaign_id AND b.status='draft') THEN RAISE(ABORT,'payout item must match an approved conversion and draft batch') END;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped affiliate payout batches from approved conversions, unique conversion inclusion, currency/campaign integrity trigger, draft/approved/paid lifecycle and manual payment reference; manager-only API, audit, UI and tests; migration 0103. No bank/wallet transfer is executed.',updated_at=CURRENT_TIMESTAMP WHERE module_key='affiliate_payout_manager';
