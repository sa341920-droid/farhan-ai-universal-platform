PRAGMA foreign_keys = ON;
-- Workspace-scoped gift cards with balance-safe redemption ledger.
CREATE TABLE IF NOT EXISTS v2_gift_cards (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 code TEXT NOT NULL,
 customer_id TEXT REFERENCES v2_customers(id) ON DELETE SET NULL,
 initial_balance REAL NOT NULL CHECK(initial_balance>0),
 balance REAL NOT NULL CHECK(balance>=0 AND balance<=initial_balance),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','redeemed','expired','cancelled')),
 expires_at TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,code)
);
CREATE TABLE IF NOT EXISTS v2_gift_card_redemptions (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 gift_card_id TEXT NOT NULL REFERENCES v2_gift_cards(id) ON DELETE CASCADE,
 amount REAL NOT NULL CHECK(amount>0),
 reference TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_gift_cards_workspace_status
 ON v2_gift_cards(workspace_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_gift_redemptions_card
 ON v2_gift_card_redemptions(workspace_id,gift_card_id,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_gift_card_redemption_guard
BEFORE INSERT ON v2_gift_card_redemptions
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_gift_cards g WHERE g.id=NEW.gift_card_id AND g.workspace_id=NEW.workspace_id
   AND g.status='active' AND g.balance>=NEW.amount
   AND (g.expires_at IS NULL OR datetime(g.expires_at)>CURRENT_TIMESTAMP)
 ) THEN RAISE(ABORT,'gift card is inactive, expired or has insufficient balance') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_gift_card_redemption_apply
AFTER INSERT ON v2_gift_card_redemptions
BEGIN
 UPDATE v2_gift_cards SET balance=balance-NEW.amount,
  status=CASE WHEN balance-NEW.amount<=0 THEN 'redeemed' ELSE status END,
  updated_at=CURRENT_TIMESTAMP
 WHERE id=NEW.gift_card_id AND workspace_id=NEW.workspace_id;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Workspace-scoped gift cards with generated codes, balances, expiry, optional customer link and atomic redemption ledger with insufficient-balance/expiry guards; scripts/test-gift-cards.mjs; migration 0135. Payment collection is not performed.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='gift_card_manager';
