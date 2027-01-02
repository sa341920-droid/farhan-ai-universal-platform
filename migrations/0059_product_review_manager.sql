PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_product_reviews (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 product_id TEXT NOT NULL REFERENCES v2_products(id) ON DELETE CASCADE,
 reviewer_name TEXT NOT NULL CHECK(length(reviewer_name)>0 AND length(reviewer_name)<=160),
 rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
 review_text TEXT NOT NULL CHECK(length(review_text)>0 AND length(review_text)<=4000),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 response_text TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 updated_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_product_reviews_workspace_status ON v2_product_reviews(workspace_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_product_reviews_product ON v2_product_reviews(workspace_id,product_id,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped product review records, 1-5 rating validation, pending/approved/rejected moderation, manager-only approval/rejection/deletion, optional response, product ownership checks, audit events, responsive UI and automated API tests; migration 0059. No public submission endpoint or external storefront integration.',updated_at=CURRENT_TIMESTAMP WHERE module_key='product_review_manager';
