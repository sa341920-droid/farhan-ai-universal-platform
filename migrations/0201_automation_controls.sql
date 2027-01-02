PRAGMA foreign_keys = ON;

-- Automation control-plane records only. Execution is deliberately separate and must be
-- performed by a trusted scheduler/dispatcher after its own authorization and safety checks.
CREATE TABLE IF NOT EXISTS v2_scheduled_tasks (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
  task_type TEXT NOT NULL CHECK(length(task_type) BETWEEN 2 AND 80),
  payload_json TEXT NOT NULL DEFAULT '{}',
  run_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','cancelled')),
  idempotency_key TEXT,
  created_by TEXT NOT NULL REFERENCES v2_users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(workspace_id,idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_v2_scheduled_tasks_due
  ON v2_scheduled_tasks(status,run_at);

CREATE TABLE IF NOT EXISTS v2_event_triggers (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL CHECK(length(event_key) BETWEEN 2 AND 100),
  conditions_json TEXT NOT NULL DEFAULT '{}',
  action_key TEXT NOT NULL CHECK(length(action_key) BETWEEN 2 AND 100),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  created_by TEXT NOT NULL REFERENCES v2_users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_event_triggers_lookup
  ON v2_event_triggers(workspace_id,event_key,enabled);

CREATE TABLE IF NOT EXISTS v2_webhook_subscriptions (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL CHECK(length(event_key) BETWEEN 2 AND 100),
  endpoint_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'disabled' CHECK(status IN ('enabled','disabled')),
  created_by TEXT NOT NULL REFERENCES v2_users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_webhook_subscriptions_event
  ON v2_webhook_subscriptions(workspace_id,event_key,status);

UPDATE v2_module_registry
SET status='IN PROGRESS', backend_status='IMPLEMENTED', database_status='IMPLEMENTED',
    permission_status='IMPLEMENTED', integration_status='IN PROGRESS',
    test_evidence='migrations/0201_automation_controls.sql; functions/api/v2/automation-controls.js; scripts/test-automation-controls.mjs; dispatcher/execution not yet implemented',
    updated_at=CURRENT_TIMESTAMP
WHERE module_key IN ('scheduled_task_manager','trigger_and_event_manager','webhook_manager');
