PRAGMA foreign_keys = ON;
-- Workspace-scoped product reviews with moderation and optional customer linkage.
CREATE TABLE IF NOT EXISTS v2_product_reviews (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 product_id TEXT NOT NULL REFERENCES v2_products(id) ON DELETE CASCADE,
 customer_id TEXT REFERENCES v2_customers(id) ON DELETE SET NULL,
 reviewer_name TEXT NOT NULL,
 rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
 title TEXT NOT NULL DEFAULT '',
 review_text TEXT NOT NULL,
 verified_purchase INTEGER NOT NULL DEFAULT 0 CHECK(verified_purchase IN (0,1)),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_product_reviews_workspace_status
 ON v2_product_reviews(workspace_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_product_reviews_product
 ON v2_product_reviews(workspace_id,product_id,status,rating);
CREATE TRIGGER IF NOT EXISTS trg_v2_product_review_workspace
BEFORE INSERT ON v2_product_reviews
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_products p WHERE p.id=NEW.product_id AND p.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'review product must belong to workspace') END;
 SELECT CASE WHEN NEW.customer_id IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM v2_customers c WHERE c.id=NEW.customer_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'review customer must belong to workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped product reviews with 1–5 rating, reviewer details, optional customer linkage, verified-purchase flag, pending/approved/rejected moderation and workspace guards; scripts/test-product-reviews.mjs; migration 0131. External review imports are not connected.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='product_review_manager';
