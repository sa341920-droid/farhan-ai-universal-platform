PRAGMA foreign_keys = ON;
-- Workspace-scoped wholesale price breaks. Existing retail prices and orders are unchanged.
CREATE TABLE IF NOT EXISTS v2_wholesale_price_tiers (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 product_id TEXT NOT NULL REFERENCES v2_products(id) ON DELETE CASCADE,
 min_quantity INTEGER NOT NULL CHECK(min_quantity>=2),
 unit_price REAL NOT NULL CHECK(unit_price>=0),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,product_id,min_quantity)
);
CREATE INDEX IF NOT EXISTS idx_v2_wholesale_tiers_product
 ON v2_wholesale_price_tiers(workspace_id,product_id,active,min_quantity);
CREATE TRIGGER IF NOT EXISTS trg_v2_wholesale_tier_workspace
BEFORE INSERT ON v2_wholesale_price_tiers
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_products p
  WHERE p.id=NEW.product_id AND p.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'wholesale tier product must belong to workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Workspace-scoped product wholesale price breaks with minimum quantity, unit price, active toggle, unique quantity tiers, product isolation and scripts/test-wholesale-pricing.mjs; migration 0109.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='wholesale_pricing_manager';
