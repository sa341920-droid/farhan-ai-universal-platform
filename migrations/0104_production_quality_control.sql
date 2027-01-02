PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_production_quality_checks (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 job_id TEXT NOT NULL REFERENCES v2_production_jobs(id) ON DELETE CASCADE,
 check_type TEXT NOT NULL CHECK(check_type IN ('design','material','printing','finishing','packaging','final')),
 result TEXT NOT NULL CHECK(result IN ('pass','fail','rework')),
 notes TEXT NOT NULL DEFAULT '',
 corrective_action TEXT NOT NULL DEFAULT '',
 checked_by TEXT NOT NULL REFERENCES v2_users(id),
 checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_production_quality_job ON v2_production_quality_checks(workspace_id,job_id,checked_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_production_quality_workspace BEFORE INSERT ON v2_production_quality_checks BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_production_jobs j WHERE j.id=NEW.job_id AND j.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'quality check job must belong to workspace') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped production quality checks by design/material/printing/finishing/packaging/final stage, pass/fail/rework results, corrective actions, job-level summary and manager/editor permissions; migration 0104, UI, audit and tests. Quality records do not automatically block job delivery.',updated_at=CURRENT_TIMESTAMP WHERE module_key='production_quality_control';
