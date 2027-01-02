PRAGMA foreign_keys = ON;
-- Gift cards are internal store-credit records; this migration does not collect or process payments.
CREATE TABLE IF NOT EXISTS v2_gift_cards (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 customer_id TEXT REFERENCES v2_customers(id) ON DELETE SET NULL,
 code_hash TEXT NOT NULL,
 code_hint TEXT NOT NULL,
 initial_balance REAL NOT NULL CHECK(initial_balance>0),
 balance REAL NOT NULL CHECK(balance>=0),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','disabled','redeemed','expired')),
 expires_at TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,code_hash)
);
CREATE TABLE IF NOT EXISTS v2_gift_card_transactions (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 gift_card_id TEXT NOT NULL REFERENCES v2_gift_cards(id) ON DELETE CASCADE,
 transaction_type TEXT NOT NULL CHECK(transaction_type IN ('redeem')),
 amount REAL NOT NULL CHECK(amount>0),
 reference TEXT NOT NULL DEFAULT '',
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_gift_cards_workspace_status
 ON v2_gift_cards(workspace_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_gift_card_transactions_card
 ON v2_gift_card_transactions(workspace_id,gift_card_id,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_gift_card_customer_workspace
BEFORE INSERT ON v2_gift_cards
WHEN NEW.customer_id IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_customers c
  WHERE c.id=NEW.customer_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'gift card customer must belong to workspace') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_gift_card_redeem_guard
BEFORE INSERT ON v2_gift_card_transactions
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_gift_cards g
  WHERE g.id=NEW.gift_card_id AND g.workspace_id=NEW.workspace_id
   AND g.status='active' AND g.balance>=NEW.amount
   AND (g.expires_at IS NULL OR g.expires_at>CURRENT_TIMESTAMP)
 ) THEN RAISE(ABORT,'gift card is unavailable, expired or has insufficient balance') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_gift_card_redeem_apply
AFTER INSERT ON v2_gift_card_transactions
BEGIN
 UPDATE v2_gift_cards
 SET balance=balance-NEW.amount,
     status=CASE WHEN balance-NEW.amount<=0 THEN 'redeemed' ELSE status END,
     updated_at=CURRENT_TIMESTAMP
 WHERE id=NEW.gift_card_id AND workspace_id=NEW.workspace_id;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped store-credit gift card issue/list/disable and atomic redemption with code hashing, balance guard, expiry check, transaction ledger, customer isolation and scripts/test-gift-cards.mjs; migration 0110. Does not collect payments.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='gift_card_manager';
