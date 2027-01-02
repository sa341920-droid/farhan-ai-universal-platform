PRAGMA foreign_keys = ON;
-- Workspace-scoped membership tiers and community member lifecycle. No payment processing is performed.
CREATE TABLE IF NOT EXISTS v2_membership_plans (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 name TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 price REAL NOT NULL DEFAULT 0 CHECK(price>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 billing_period TEXT NOT NULL DEFAULT 'monthly' CHECK(billing_period IN ('monthly','yearly','lifetime')),
 benefits_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(benefits_json)),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,name)
);
CREATE TABLE IF NOT EXISTS v2_community_memberships (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 plan_id TEXT NOT NULL REFERENCES v2_membership_plans(id),
 customer_id TEXT REFERENCES v2_customers(id) ON DELETE SET NULL,
 member_name TEXT NOT NULL,
 email TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('trial','active','past_due','cancelled','expired')),
 start_date TEXT NOT NULL,
 end_date TEXT,
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(end_date IS NULL OR end_date>=start_date)
);
CREATE INDEX IF NOT EXISTS idx_v2_membership_plans_workspace_status
 ON v2_membership_plans(workspace_id,status,name);
CREATE INDEX IF NOT EXISTS idx_v2_community_memberships_workspace_status
 ON v2_community_memberships(workspace_id,status,end_date);
CREATE TRIGGER IF NOT EXISTS trg_v2_community_membership_workspace
BEFORE INSERT ON v2_community_memberships
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_membership_plans p WHERE p.id=NEW.plan_id AND p.workspace_id=NEW.workspace_id AND p.status='active'
 ) THEN RAISE(ABORT,'membership plan must be active in workspace') END;
 SELECT CASE WHEN NEW.customer_id IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM v2_customers c WHERE c.id=NEW.customer_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'membership customer must belong to workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped membership tiers, benefits, prices, billing periods and member lifecycle with plan/customer workspace guards; scripts/test-membership-community.mjs; migration 0134. Recurring billing and gated content delivery are not connected.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='membership_community';
