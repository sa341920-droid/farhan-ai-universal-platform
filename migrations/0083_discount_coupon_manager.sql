PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_store_coupons (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 code TEXT NOT NULL CHECK(length(code) BETWEEN 3 AND 40),
 discount_type TEXT NOT NULL CHECK(discount_type IN ('percent','fixed')),
 discount_value REAL NOT NULL CHECK(discount_value>0),
 max_discount REAL CHECK(max_discount IS NULL OR max_discount>=0),
 min_subtotal REAL NOT NULL DEFAULT 0 CHECK(min_subtotal>=0),
 usage_limit INTEGER CHECK(usage_limit IS NULL OR usage_limit>0),
 usage_count INTEGER NOT NULL DEFAULT 0 CHECK(usage_count>=0),
 starts_at TEXT,
 expires_at TEXT,
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,code),
 CHECK(discount_type<>'percent' OR discount_value<=100),
 CHECK(expires_at IS NULL OR starts_at IS NULL OR expires_at>=starts_at)
);
CREATE TABLE IF NOT EXISTS v2_store_coupon_redemptions (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 coupon_id TEXT NOT NULL REFERENCES v2_store_coupons(id) ON DELETE RESTRICT,
 order_id TEXT NOT NULL REFERENCES v2_store_orders(id) ON DELETE CASCADE,
 reversed INTEGER NOT NULL DEFAULT 0 CHECK(reversed IN (0,1)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,order_id)
);
ALTER TABLE v2_store_orders ADD COLUMN coupon_id TEXT REFERENCES v2_store_coupons(id);
ALTER TABLE v2_store_orders ADD COLUMN coupon_code TEXT NOT NULL DEFAULT '';
ALTER TABLE v2_store_orders ADD COLUMN discount_amount REAL NOT NULL DEFAULT 0 CHECK(discount_amount>=0);
CREATE INDEX IF NOT EXISTS idx_v2_store_coupons_workspace_active ON v2_store_coupons(workspace_id,active,code);
CREATE INDEX IF NOT EXISTS idx_v2_coupon_redemptions_coupon ON v2_store_coupon_redemptions(workspace_id,coupon_id);
CREATE TRIGGER IF NOT EXISTS trg_v2_coupon_redemption_validate BEFORE INSERT ON v2_store_coupon_redemptions BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_store_coupons c JOIN v2_store_orders o ON o.id=NEW.order_id AND o.workspace_id=NEW.workspace_id WHERE c.id=NEW.coupon_id AND c.workspace_id=NEW.workspace_id AND c.active=1 AND (c.usage_limit IS NULL OR c.usage_count<c.usage_limit) AND (c.starts_at IS NULL OR c.starts_at<=date('now')) AND (c.expires_at IS NULL OR c.expires_at>=date('now')) AND o.coupon_id=c.id AND o.coupon_code=c.code AND o.subtotal>=c.min_subtotal) THEN RAISE(ABORT,'coupon invalid, expired, exhausted or order does not qualify') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_coupon_redemption_count AFTER INSERT ON v2_store_coupon_redemptions BEGIN UPDATE v2_store_coupons SET usage_count=usage_count+1,updated_at=CURRENT_TIMESTAMP WHERE id=NEW.coupon_id AND workspace_id=NEW.workspace_id; END;
CREATE TRIGGER IF NOT EXISTS trg_v2_coupon_redemption_reverse AFTER UPDATE OF status ON v2_store_orders WHEN OLD.status<>'cancelled' AND NEW.status='cancelled' BEGIN
 UPDATE v2_store_coupons SET usage_count=MAX(0,usage_count-1),updated_at=CURRENT_TIMESTAMP WHERE id=(SELECT coupon_id FROM v2_store_coupon_redemptions WHERE order_id=NEW.id AND workspace_id=NEW.workspace_id AND reversed=0);
 UPDATE v2_store_coupon_redemptions SET reversed=1 WHERE order_id=NEW.id AND workspace_id=NEW.workspace_id AND reversed=0;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped percentage/fixed coupons with min subtotal, max discount, usage limits, date windows and active controls; public checkout server-side discount calculation and atomic redemption, cancellation usage reversal, manager UI and automated tests; migration 0083.',updated_at=CURRENT_TIMESTAMP WHERE module_key='discount_coupon_manager';
