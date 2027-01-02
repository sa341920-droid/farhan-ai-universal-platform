PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS v2_automation_failures (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL CHECK(source_type IN ('scheduled_task','event_trigger','webhook')),
  source_id TEXT NOT NULL,
  attempt_number INTEGER NOT NULL DEFAULT 1 CHECK(attempt_number BETWEEN 1 AND 100),
  max_attempts INTEGER NOT NULL DEFAULT 3 CHECK(max_attempts BETWEEN 1 AND 10),
  status TEXT NOT NULL DEFAULT 'failed' CHECK(status IN ('failed','retry_queued','resolved','abandoned')),
  error_code TEXT NOT NULL DEFAULT '',
  error_message TEXT NOT NULL DEFAULT '',
  retry_at TEXT,
  created_by TEXT NOT NULL REFERENCES v2_users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_automation_failures_retry
  ON v2_automation_failures(workspace_id,status,retry_at);

UPDATE v2_module_registry
SET status='IN PROGRESS', backend_status='IMPLEMENTED', database_status='IMPLEMENTED',
    permission_status='IMPLEMENTED', integration_status='IN PROGRESS',
    test_evidence='migrations/0203_automation_failures.sql; functions/api/v2/retry-manager.js; scripts/test-retry-manager.mjs; execution worker and automatic retry dispatcher pending',
    updated_at=CURRENT_TIMESTAMP
WHERE module_key='retry_and_failure_manager';
