PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_automation_execution_history (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 automation_name TEXT NOT NULL,
 trigger_type TEXT NOT NULL CHECK(trigger_type IN ('manual','scheduled','webhook','event','retry')),
 run_status TEXT NOT NULL DEFAULT 'queued' CHECK(run_status IN ('queued','running','succeeded','failed','cancelled')),
 started_at TEXT,
 finished_at TEXT,
 duration_ms INTEGER CHECK(duration_ms IS NULL OR duration_ms>=0),
 error_message TEXT NOT NULL DEFAULT '',
 result_summary TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_automation_history_workspace_started ON v2_automation_execution_history(workspace_id,started_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='WORKSPACE_RUN_HISTORY_API',test_evidence='Workspace-scoped automation execution log supports run creation, queued/running/succeeded/failed/cancelled states, timestamps, duration, error and result summary; workspace write permissions and audit events. Automation engines must call this API to populate records; this is not a scheduler/runner. UI public/automation-execution-history.html; API functions/api/v2/automation-execution-history.js; tests scripts/test-automation-execution-history.mjs; migration 0155.',updated_at=CURRENT_TIMESTAMP WHERE module_key='automation_execution_history';
