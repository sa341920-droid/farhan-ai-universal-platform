PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_marketplace_sellers (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 seller_code TEXT NOT NULL, store_name TEXT NOT NULL CHECK(length(store_name) BETWEEN 1 AND 160),
 owner_name TEXT NOT NULL, email TEXT, phone TEXT, country TEXT NOT NULL DEFAULT 'Pakistan',
 commission_rate REAL NOT NULL DEFAULT 0 CHECK(commission_rate>=0 AND commission_rate<=100),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','suspended','rejected')),
 notes TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,seller_code), UNIQUE(id,workspace_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_seller_email ON v2_marketplace_sellers(workspace_id,email) WHERE email IS NOT NULL AND email<>'';
CREATE INDEX IF NOT EXISTS idx_v2_sellers_status ON v2_marketplace_sellers(workspace_id,status,store_name);
CREATE TABLE IF NOT EXISTS v2_seller_listings (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 seller_id TEXT NOT NULL, product_id TEXT NOT NULL REFERENCES v2_products(id) ON DELETE RESTRICT,
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 200), listing_price REAL NOT NULL CHECK(listing_price>=0),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','paused')),
 reviewed_by TEXT REFERENCES v2_users(id), reviewed_at TEXT, created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,seller_id,product_id),
 FOREIGN KEY(seller_id,workspace_id) REFERENCES v2_marketplace_sellers(id,workspace_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_v2_seller_listings_status ON v2_seller_listings(workspace_id,status,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_seller_listing_workspace BEFORE INSERT ON v2_seller_listings
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_marketplace_sellers s WHERE s.id=NEW.seller_id AND s.workspace_id=NEW.workspace_id AND s.status='approved') THEN RAISE(ABORT,'seller must be approved in workspace') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_products p WHERE p.id=NEW.product_id AND p.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'product must belong to workspace') END;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped marketplace seller onboarding and moderation, commission rates, seller-to-product listings, approval workflow, workspace triggers, manager permissions, audit, UI and scripts/test-sellers.mjs; migration 0030. No checkout or payouts.',updated_at=CURRENT_TIMESTAMP WHERE module_key='vendor_seller_manager';
