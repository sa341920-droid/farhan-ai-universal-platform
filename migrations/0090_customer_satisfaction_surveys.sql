PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_customer_surveys (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 slug TEXT NOT NULL CHECK(length(slug) BETWEEN 3 AND 80),
 title TEXT NOT NULL CHECK(length(title) BETWEEN 3 AND 160),
 description TEXT NOT NULL DEFAULT '',
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,slug)
);
CREATE TABLE IF NOT EXISTS v2_customer_survey_responses (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 survey_id TEXT NOT NULL REFERENCES v2_customer_surveys(id) ON DELETE CASCADE,
 rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
 respondent_name TEXT NOT NULL DEFAULT '',
 comment TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_customer_surveys_workspace ON v2_customer_surveys(workspace_id,active);
CREATE INDEX IF NOT EXISTS idx_v2_customer_survey_responses_survey ON v2_customer_survey_responses(workspace_id,survey_id,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_customer_survey_response_workspace BEFORE INSERT ON v2_customer_survey_responses BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_customer_surveys s WHERE s.id=NEW.survey_id AND s.workspace_id=NEW.workspace_id AND s.active=1) THEN RAISE(ABORT,'survey is inactive or outside workspace') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped public CSAT surveys with 1-5 rating and optional comment/name, manager survey creation/activation, response counts/average/distribution, public shareable survey page and automated tests; migration 0090. No outbound survey messaging.',updated_at=CURRENT_TIMESTAMP WHERE module_key='customer_satisfaction_surveys';
