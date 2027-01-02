PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_shipping_zones (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 zone_name TEXT NOT NULL CHECK(length(zone_name)>0 AND length(zone_name)<=120),
 city TEXT NOT NULL CHECK(length(city)>0 AND length(city)<=100),
 shipping_fee REAL NOT NULL CHECK(shipping_fee>=0),
 free_shipping_min REAL CHECK(free_shipping_min IS NULL OR free_shipping_min>=0),
 estimated_days INTEGER NOT NULL DEFAULT 3 CHECK(estimated_days BETWEEN 1 AND 30),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_shipping_zone_city ON v2_shipping_zones(workspace_id,lower(city));
CREATE INDEX IF NOT EXISTS idx_v2_shipping_zone_active ON v2_shipping_zones(workspace_id,active);
ALTER TABLE v2_store_orders ADD COLUMN shipping_zone_id TEXT REFERENCES v2_shipping_zones(id);
ALTER TABLE v2_store_orders ADD COLUMN shipping_city TEXT NOT NULL DEFAULT '';
ALTER TABLE v2_store_orders ADD COLUMN shipping_fee REAL NOT NULL DEFAULT 0 CHECK(shipping_fee>=0);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped exact-city shipping zones, fees, free-shipping thresholds and estimated days; public checkout calculates server-side shipping and total, stores zone/city/fee, manager zone controls, UI and automated tests; migration 0080. No courier integration.',updated_at=CURRENT_TIMESTAMP WHERE module_key='shipping_manager';
