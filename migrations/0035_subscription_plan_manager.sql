PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_subscription_plans (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 plan_code TEXT NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
 price REAL NOT NULL CHECK(price>=0), currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 billing_interval TEXT NOT NULL CHECK(billing_interval IN ('weekly','monthly','quarterly','yearly')),
 trial_days INTEGER NOT NULL DEFAULT 0 CHECK(trial_days BETWEEN 0 AND 365),
 is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(workspace_id,plan_code), UNIQUE(id,workspace_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_subscription_plans_active ON v2_subscription_plans(workspace_id,is_active,name);
CREATE TABLE IF NOT EXISTS v2_client_subscriptions (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 client_id TEXT NOT NULL, plan_id TEXT NOT NULL, plan_name TEXT NOT NULL, price REAL NOT NULL CHECK(price>=0),
 currency TEXT NOT NULL CHECK(length(currency)=3), billing_interval TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('trial','active','past_due','cancelled','expired')),
 start_date TEXT NOT NULL, next_billing_date TEXT, notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(plan_id,workspace_id) REFERENCES v2_subscription_plans(id,workspace_id),
 UNIQUE(id,workspace_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_client_subscriptions_status ON v2_client_subscriptions(workspace_id,status,next_billing_date);
CREATE TRIGGER IF NOT EXISTS trg_v2_client_subscription_workspace BEFORE INSERT ON v2_client_subscriptions
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_clients c WHERE c.id=NEW.client_id AND c.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'client must belong to subscription workspace') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_subscription_plans p WHERE p.id=NEW.plan_id AND p.workspace_id=NEW.workspace_id AND p.is_active=1) THEN RAISE(ABORT,'plan must be active in subscription workspace') END;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped subscription plan catalog with price/currency/interval/trial days, client subscription assignment, status lifecycle, workspace triggers, manager permissions, audit, UI and scripts/test-subscriptions.mjs; migration 0035. No recurring billing or payment gateway.',updated_at=CURRENT_TIMESTAMP WHERE module_key='subscription_plan_manager';
