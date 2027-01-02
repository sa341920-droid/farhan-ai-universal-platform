PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_loyalty_rewards (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 name TEXT NOT NULL CHECK(length(name) BETWEEN 2 AND 160),
 description TEXT NOT NULL DEFAULT '',
 points_cost INTEGER NOT NULL CHECK(points_cost>0),
 stock_quantity INTEGER CHECK(stock_quantity IS NULL OR stock_quantity>=0),
 redeemed_count INTEGER NOT NULL DEFAULT 0 CHECK(redeemed_count>=0),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(id,workspace_id)
);
CREATE TABLE IF NOT EXISTS v2_loyalty_redemptions (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 redemption_code TEXT NOT NULL,
 account_id TEXT NOT NULL,
 reward_id TEXT NOT NULL,
 reward_name TEXT NOT NULL,
 points_cost INTEGER NOT NULL CHECK(points_cost>0),
 status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','approved','fulfilled','cancelled')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 reviewed_by TEXT REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(account_id,workspace_id) REFERENCES v2_loyalty_accounts(id,workspace_id) ON DELETE RESTRICT,
 FOREIGN KEY(reward_id,workspace_id) REFERENCES v2_loyalty_rewards(id,workspace_id) ON DELETE RESTRICT,
 UNIQUE(workspace_id,redemption_code)
);
CREATE INDEX IF NOT EXISTS idx_v2_loyalty_rewards_workspace ON v2_loyalty_rewards(workspace_id,active,name);
CREATE INDEX IF NOT EXISTS idx_v2_loyalty_redemptions_workspace ON v2_loyalty_redemptions(workspace_id,status,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_loyalty_redemption_validate BEFORE INSERT ON v2_loyalty_redemptions BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_loyalty_accounts a JOIN v2_loyalty_rewards r ON r.id=NEW.reward_id AND r.workspace_id=NEW.workspace_id WHERE a.id=NEW.account_id AND a.workspace_id=NEW.workspace_id AND a.status='active' AND r.active=1 AND a.points_balance>=r.points_cost AND (r.stock_quantity IS NULL OR r.stock_quantity>0) AND r.points_cost=NEW.points_cost AND r.name=NEW.reward_name) THEN RAISE(ABORT,'loyalty account or reward is inactive, unavailable or has insufficient points') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_loyalty_redemption_apply AFTER INSERT ON v2_loyalty_redemptions BEGIN
 UPDATE v2_loyalty_accounts SET points_balance=points_balance-NEW.points_cost,updated_at=CURRENT_TIMESTAMP WHERE id=NEW.account_id AND workspace_id=NEW.workspace_id;
 INSERT INTO v2_loyalty_transactions(id,workspace_id,account_id,transaction_type,points,reason,reference,created_by) VALUES(lower(hex(randomblob(16))),NEW.workspace_id,NEW.account_id,'redeem',NEW.points_cost,'Reward redemption: '||NEW.reward_name,NEW.redemption_code,NEW.created_by);
 UPDATE v2_loyalty_rewards SET stock_quantity=CASE WHEN stock_quantity IS NULL THEN NULL ELSE stock_quantity-1 END,redeemed_count=redeemed_count+1,updated_at=CURRENT_TIMESTAMP WHERE id=NEW.reward_id AND workspace_id=NEW.workspace_id;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_loyalty_redemption_refund AFTER UPDATE OF status ON v2_loyalty_redemptions WHEN OLD.status<>'cancelled' AND NEW.status='cancelled' BEGIN
 UPDATE v2_loyalty_accounts SET points_balance=points_balance+NEW.points_cost,updated_at=CURRENT_TIMESTAMP WHERE id=NEW.account_id AND workspace_id=NEW.workspace_id;
 INSERT INTO v2_loyalty_transactions(id,workspace_id,account_id,transaction_type,points,reason,reference,created_by) VALUES(lower(hex(randomblob(16))),NEW.workspace_id,NEW.account_id,'award',NEW.points_cost,'Cancelled reward redemption refund',NEW.redemption_code,NEW.reviewed_by);
 UPDATE v2_loyalty_rewards SET stock_quantity=CASE WHEN stock_quantity IS NULL THEN NULL ELSE stock_quantity+1 END,redeemed_count=MAX(0,redeemed_count-1),updated_at=CURRENT_TIMESTAMP WHERE id=NEW.reward_id AND workspace_id=NEW.workspace_id;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped loyalty reward catalog with points cost and optional stock, atomic point deduction and immutable ledger entry on redemption, cancellation refund and stock restore triggers, manager reward controls, staff redemption processing, UI and tests; migration 0101. No points-to-cash payout.',updated_at=CURRENT_TIMESTAMP WHERE module_key='loyalty_rewards_manager';
