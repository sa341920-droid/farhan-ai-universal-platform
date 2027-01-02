PRAGMA foreign_keys = ON;
ALTER TABLE v2_orders ADD COLUMN coupon_id TEXT REFERENCES v2_coupons(id);
CREATE TABLE IF NOT EXISTS v2_coupons (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 code TEXT NOT NULL,
 discount_type TEXT NOT NULL CHECK(discount_type IN ('fixed','percent')),
 discount_value REAL NOT NULL CHECK(discount_value>0),
 minimum_subtotal REAL NOT NULL DEFAULT 0 CHECK(minimum_subtotal>=0),
 maximum_discount REAL,
 max_uses INTEGER,
 starts_on TEXT,
 ends_on TEXT,
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,code),
 CHECK(discount_type<>'percent' OR discount_value<=100),
 CHECK(maximum_discount IS NULL OR maximum_discount>=0),
 CHECK(max_uses IS NULL OR max_uses>0),
 CHECK(starts_on IS NULL OR ends_on IS NULL OR ends_on>=starts_on)
);
CREATE TABLE IF NOT EXISTS v2_coupon_redemptions (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 coupon_id TEXT NOT NULL REFERENCES v2_coupons(id) ON DELETE RESTRICT,
 order_id TEXT NOT NULL REFERENCES v2_orders(id) ON DELETE CASCADE,
 applied_discount REAL NOT NULL CHECK(applied_discount>=0),
 redeemed_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,order_id),
 UNIQUE(coupon_id,order_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_coupons_workspace_active ON v2_coupons(workspace_id,active,code);
CREATE INDEX IF NOT EXISTS idx_v2_coupon_redemptions_coupon ON v2_coupon_redemptions(workspace_id,coupon_id);
CREATE TRIGGER IF NOT EXISTS trg_v2_coupon_redemption_limits BEFORE INSERT ON v2_coupon_redemptions BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_coupons c WHERE c.id=NEW.coupon_id AND c.workspace_id=NEW.workspace_id AND c.active=1) THEN RAISE(ABORT,'coupon inactive or outside workspace') END;
 SELECT CASE WHEN (SELECT max_uses FROM v2_coupons WHERE id=NEW.coupon_id AND workspace_id=NEW.workspace_id) IS NOT NULL AND (SELECT COUNT(*) FROM v2_coupon_redemptions WHERE coupon_id=NEW.coupon_id AND workspace_id=NEW.workspace_id)>=(SELECT max_uses FROM v2_coupons WHERE id=NEW.coupon_id AND workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'coupon usage limit reached') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_coupon_redemption_order_match BEFORE INSERT ON v2_coupon_redemptions BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_orders o WHERE o.id=NEW.order_id AND o.workspace_id=NEW.workspace_id AND o.coupon_id=NEW.coupon_id AND o.discount=NEW.applied_discount) THEN RAISE(ABORT,'coupon redemption must match the discounted workspace order') END;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped fixed/percentage coupon rules, date/minimum/maximum/usage limits, atomic redemption against a workspace order, order discount and total update, unique redemption and database usage-limit trigger, manager controls, audit events, UI and automated tests; migration 0064.',updated_at=CURRENT_TIMESTAMP WHERE module_key='coupon_and_discount_manager';
