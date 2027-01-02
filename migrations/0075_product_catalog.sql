PRAGMA foreign_keys = ON;
ALTER TABLE v2_products ADD COLUMN store_visible INTEGER NOT NULL DEFAULT 0 CHECK(store_visible IN (0,1));
ALTER TABLE v2_products ADD COLUMN store_category TEXT NOT NULL DEFAULT '' CHECK(length(store_category)<=100);
CREATE INDEX IF NOT EXISTS idx_v2_products_public_catalog ON v2_products(workspace_id,store_visible,store_category,name);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped product catalog publication controls, public workspace-slug catalog endpoint exposing only explicitly published products, category/search storefront, stock availability and price display; migration 0075, manager permissions and automated tests. Checkout/payment are not included.',updated_at=CURRENT_TIMESTAMP WHERE module_key='product_catalog';
