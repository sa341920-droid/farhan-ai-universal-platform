PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_production_jobs (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 job_number TEXT NOT NULL,
 client_id TEXT REFERENCES v2_clients(id) ON DELETE RESTRICT,
 client_name TEXT NOT NULL,
 service_type TEXT NOT NULL CHECK(length(service_type) BETWEEN 1 AND 100),
 item_description TEXT NOT NULL CHECK(length(item_description) BETWEEN 1 AND 500),
 quantity REAL NOT NULL CHECK(quantity>0),
 material TEXT NOT NULL DEFAULT '',
 specifications TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','prepress','printing','finishing','quality_check','ready','delivered','cancelled')),
 assigned_to TEXT REFERENCES v2_users(id) ON DELETE SET NULL,
 due_date TEXT,
 price REAL NOT NULL DEFAULT 0 CHECK(price>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,job_number)
);
CREATE INDEX IF NOT EXISTS idx_v2_production_jobs_status_due ON v2_production_jobs(workspace_id,status,due_date);
CREATE TRIGGER IF NOT EXISTS trg_v2_production_client_workspace_insert
BEFORE INSERT ON v2_production_jobs WHEN NEW.client_id IS NOT NULL
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_clients c WHERE c.id=NEW.client_id AND c.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'client must belong to production workspace') END; END;
CREATE TRIGGER IF NOT EXISTS trg_v2_production_assignee_workspace_insert
BEFORE INSERT ON v2_production_jobs WHEN NEW.assigned_to IS NOT NULL
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.assigned_to AND m.workspace_id=NEW.workspace_id AND m.status='active') THEN RAISE(ABORT,'assignee must be active workspace member') END; END;
CREATE TRIGGER IF NOT EXISTS trg_v2_production_assignee_workspace_update
BEFORE UPDATE OF assigned_to,workspace_id ON v2_production_jobs WHEN NEW.assigned_to IS NOT NULL
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.assigned_to AND m.workspace_id=NEW.workspace_id AND m.status='active') THEN RAISE(ABORT,'assignee must be active workspace member') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped production jobs for printing/custom work, client and active-member triggers, quantity/material/specs, due dates and guarded production lifecycle; scripts/test-production-jobs.mjs; migration 0025',updated_at=CURRENT_TIMESTAMP WHERE module_key='production_job_manager';
