PRAGMA foreign_keys = ON;
-- Workspace-scoped freelance job listings and internal applicant pipeline.
CREATE TABLE IF NOT EXISTS v2_freelance_jobs (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 description TEXT NOT NULL,
 skills_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(skills_json)),
 budget_min REAL NOT NULL DEFAULT 0 CHECK(budget_min>=0),
 budget_max REAL NOT NULL DEFAULT 0 CHECK(budget_max>=budget_min),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 job_type TEXT NOT NULL DEFAULT 'fixed' CHECK(job_type IN ('fixed','hourly')),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','open','paused','filled','closed')),
 due_date TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_freelance_applications (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 job_id TEXT NOT NULL REFERENCES v2_freelance_jobs(id) ON DELETE CASCADE,
 applicant_name TEXT NOT NULL,
 email TEXT NOT NULL DEFAULT '',
 proposal TEXT NOT NULL,
 bid_amount REAL NOT NULL DEFAULT 0 CHECK(bid_amount>=0),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','shortlisted','accepted','rejected','withdrawn')),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_freelance_jobs_workspace_status
 ON v2_freelance_jobs(workspace_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_freelance_applications_job_status
 ON v2_freelance_applications(workspace_id,job_id,status,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_freelance_application_workspace
BEFORE INSERT ON v2_freelance_applications
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_freelance_jobs j WHERE j.id=NEW.job_id AND j.workspace_id=NEW.workspace_id AND j.status='open'
 ) THEN RAISE(ABORT,'freelance job must be open in workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped freelance job listings, budgets, skills, job types, applicant proposals and shortlist/accept/reject pipeline with open-job workspace guard; scripts/test-freelance-jobs.mjs; migration 0132. Public marketplace discovery and payouts are not connected.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='freelance_job_manager';
