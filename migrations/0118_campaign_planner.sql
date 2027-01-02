PRAGMA foreign_keys = ON;
-- Internal marketing campaign planning; this does not publish posts or spend advertising budgets.
CREATE TABLE IF NOT EXISTS v2_campaign_plans (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 name TEXT NOT NULL,
 objective TEXT NOT NULL DEFAULT '',
 target_audience TEXT NOT NULL DEFAULT '',
 channels_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(channels_json)),
 start_date TEXT,
 end_date TEXT,
 budget_limit REAL NOT NULL DEFAULT 0 CHECK(budget_limit>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','paused','completed','cancelled')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(start_date IS NULL OR end_date IS NULL OR end_date>=start_date)
);
CREATE TABLE IF NOT EXISTS v2_campaign_tasks (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 campaign_id TEXT NOT NULL REFERENCES v2_campaign_plans(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 due_at TEXT,
 status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','in_progress','done','cancelled')),
 assigned_to TEXT REFERENCES v2_users(id),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_campaign_plans_workspace_status
 ON v2_campaign_plans(workspace_id,status,start_date);
CREATE INDEX IF NOT EXISTS idx_v2_campaign_tasks_campaign
 ON v2_campaign_tasks(workspace_id,campaign_id,status,due_at);
CREATE TRIGGER IF NOT EXISTS trg_v2_campaign_task_workspace
BEFORE INSERT ON v2_campaign_tasks
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_campaign_plans c
  WHERE c.id=NEW.campaign_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'campaign task must belong to workspace') END;
 SELECT CASE WHEN NEW.assigned_to IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM v2_workspace_members m
  WHERE m.user_id=NEW.assigned_to AND m.workspace_id=NEW.workspace_id AND m.status='active'
 ) THEN RAISE(ABORT,'campaign assignee must be an active workspace member') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped campaign planning with objectives, audience, channel list, date range, budget ceiling, campaign statuses and assigned task tracking; workspace/assignee guards and scripts/test-campaign-planner.mjs; migration 0118. External publishing and ad spend are not performed.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='campaign_planner';
