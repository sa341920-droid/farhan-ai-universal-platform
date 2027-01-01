PRAGMA foreign_keys = ON;
-- Additive ERP tenant scope. Existing records are assigned to a private default workspace per owner.
-- No legacy tables are dropped, renamed, or rewritten.
INSERT OR IGNORE INTO v2_workspaces(id,name,slug,owner_user_id)
SELECT 'legacy-' || id, display_name || ' Workspace',
       'legacy-' || substr(replace(id,'-',''),1,40), id
FROM v2_users;
INSERT OR IGNORE INTO v2_workspace_members(workspace_id,user_id,role,status)
SELECT 'legacy-' || id, id, 'owner', 'active' FROM v2_users;

ALTER TABLE v2_products ADD COLUMN workspace_id TEXT REFERENCES v2_workspaces(id);
ALTER TABLE v2_customers ADD COLUMN workspace_id TEXT REFERENCES v2_workspaces(id);
ALTER TABLE v2_orders ADD COLUMN workspace_id TEXT REFERENCES v2_workspaces(id);
ALTER TABLE v2_order_items ADD COLUMN workspace_id TEXT REFERENCES v2_workspaces(id);
ALTER TABLE v2_inventory_movements ADD COLUMN workspace_id TEXT REFERENCES v2_workspaces(id);
ALTER TABLE v2_ledger_entries ADD COLUMN workspace_id TEXT REFERENCES v2_workspaces(id);
ALTER TABLE v2_social_drafts ADD COLUMN workspace_id TEXT REFERENCES v2_workspaces(id);
ALTER TABLE v2_approvals ADD COLUMN workspace_id TEXT REFERENCES v2_workspaces(id);

UPDATE v2_products SET workspace_id='legacy-' || user_id WHERE workspace_id IS NULL;
UPDATE v2_customers SET workspace_id='legacy-' || user_id WHERE workspace_id IS NULL;
UPDATE v2_orders SET workspace_id='legacy-' || user_id WHERE workspace_id IS NULL;
UPDATE v2_order_items SET workspace_id=(SELECT o.workspace_id FROM v2_orders o WHERE o.id=v2_order_items.order_id) WHERE workspace_id IS NULL;
UPDATE v2_inventory_movements SET workspace_id='legacy-' || user_id WHERE workspace_id IS NULL;
UPDATE v2_ledger_entries SET workspace_id='legacy-' || user_id WHERE workspace_id IS NULL;
UPDATE v2_social_drafts SET workspace_id='legacy-' || user_id WHERE workspace_id IS NULL;
UPDATE v2_approvals SET workspace_id='legacy-' || user_id WHERE workspace_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_v2_products_workspace ON v2_products(workspace_id,created_at);
CREATE INDEX IF NOT EXISTS idx_v2_customers_workspace ON v2_customers(workspace_id,created_at);
CREATE INDEX IF NOT EXISTS idx_v2_orders_workspace ON v2_orders(workspace_id,created_at);
CREATE INDEX IF NOT EXISTS idx_v2_order_items_workspace ON v2_order_items(workspace_id,order_id);
CREATE INDEX IF NOT EXISTS idx_v2_inventory_workspace ON v2_inventory_movements(workspace_id,created_at);
CREATE INDEX IF NOT EXISTS idx_v2_ledger_workspace ON v2_ledger_entries(workspace_id,created_at);
CREATE INDEX IF NOT EXISTS idx_v2_social_workspace ON v2_social_drafts(workspace_id,created_at);
CREATE INDEX IF NOT EXISTS idx_v2_approvals_workspace ON v2_approvals(workspace_id,status);
