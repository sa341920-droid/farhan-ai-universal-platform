PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_production_job_costs (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 job_id TEXT NOT NULL REFERENCES v2_production_jobs(id) ON DELETE CASCADE,
 cost_type TEXT NOT NULL CHECK(cost_type IN ('material','labor','overhead','outsourcing','other')),
 description TEXT NOT NULL CHECK(length(description)>0 AND length(description)<=300),
 quantity REAL NOT NULL CHECK(quantity>0),
 unit_cost REAL NOT NULL CHECK(unit_cost>=0),
 amount REAL NOT NULL CHECK(amount>=0),
 currency TEXT NOT NULL CHECK(length(currency)=3),
 recorded_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_job_costs_workspace_job ON v2_production_job_costs(workspace_id,job_id,created_at);
CREATE TRIGGER IF NOT EXISTS trg_v2_job_cost_workspace_insert BEFORE INSERT ON v2_production_job_costs BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_production_jobs j WHERE j.id=NEW.job_id AND j.workspace_id=NEW.workspace_id AND j.currency=NEW.currency) THEN RAISE(ABORT,'job cost must match job workspace and currency') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_job_cost_workspace_update BEFORE UPDATE OF job_id,workspace_id,currency ON v2_production_job_costs BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_production_jobs j WHERE j.id=NEW.job_id AND j.workspace_id=NEW.workspace_id AND j.currency=NEW.currency) THEN RAISE(ABORT,'job cost must match job workspace and currency') END;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped production job costing by materials, labor, overhead, outsourcing and other costs; currency consistency triggers, calculated cost/profit/margin per job, manager add/update, audit events, UI and automated tests; migration 0088. No automatic time or material consumption tracking.',updated_at=CURRENT_TIMESTAMP WHERE module_key='job_costing';
