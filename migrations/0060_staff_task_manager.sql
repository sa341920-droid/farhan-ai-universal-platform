PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_staff_tasks (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL CHECK(length(title)>0 AND length(title)<=180),
 description TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','in_progress','done','blocked','cancelled')),
 priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),
 assigned_to TEXT REFERENCES v2_users(id) ON DELETE SET NULL,
 due_date TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 updated_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_staff_tasks_workspace_status ON v2_staff_tasks(workspace_id,status,due_date);
CREATE INDEX IF NOT EXISTS idx_v2_staff_tasks_assignee ON v2_staff_tasks(workspace_id,assigned_to,status);
CREATE TRIGGER IF NOT EXISTS trg_v2_staff_tasks_assignee_insert BEFORE INSERT ON v2_staff_tasks WHEN NEW.assigned_to IS NOT NULL BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.assigned_to AND m.workspace_id=NEW.workspace_id AND m.status='active') THEN RAISE(ABORT,'staff task assignee must be an active workspace member') END; END;
CREATE TRIGGER IF NOT EXISTS trg_v2_staff_tasks_assignee_update BEFORE UPDATE OF assigned_to,workspace_id ON v2_staff_tasks WHEN NEW.assigned_to IS NOT NULL BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.assigned_to AND m.workspace_id=NEW.workspace_id AND m.status='active') THEN RAISE(ABORT,'staff task assignee must be an active workspace member') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-wide operational staff tasks independent of client projects, active-member assignment, manager task creation/editing, employee own-task status updates, priority/due-date filters, audit events, responsive UI and automated API tests; migration 0060. No external messaging integration.',updated_at=CURRENT_TIMESTAMP WHERE module_key='staff_task_manager';
