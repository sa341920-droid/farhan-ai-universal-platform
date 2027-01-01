PRAGMA foreign_keys = ON;
-- Client projects and delivery tasks. All records are scoped to the active workspace.
CREATE TABLE IF NOT EXISTS v2_client_projects (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 client_id TEXT NOT NULL REFERENCES v2_clients(id) ON DELETE RESTRICT,
 project_code TEXT,
 title TEXT NOT NULL,
 description TEXT,
 status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','active','on_hold','completed','cancelled')),
 budget_amount REAL NOT NULL DEFAULT 0 CHECK(budget_amount>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 start_date TEXT,
 due_date TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(id,workspace_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_client_projects_workspace_code
 ON v2_client_projects(workspace_id,project_code) WHERE project_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_v2_client_projects_workspace_status
 ON v2_client_projects(workspace_id,status,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_client_projects_client_workspace_insert
BEFORE INSERT ON v2_client_projects
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_clients c WHERE c.id=NEW.client_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'client must belong to project workspace') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_client_projects_client_workspace_update
BEFORE UPDATE OF client_id,workspace_id ON v2_client_projects
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_clients c WHERE c.id=NEW.client_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'client must belong to project workspace') END;
END;
CREATE TABLE IF NOT EXISTS v2_client_project_tasks (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 project_id TEXT NOT NULL,
 title TEXT NOT NULL,
 description TEXT,
 status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','in_progress','review','done','blocked','cancelled')),
 priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),
 assigned_to TEXT REFERENCES v2_users(id) ON DELETE SET NULL,
 due_date TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(project_id,workspace_id) REFERENCES v2_client_projects(id,workspace_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_v2_client_project_tasks_project
 ON v2_client_project_tasks(workspace_id,project_id,status,due_date);
CREATE TRIGGER IF NOT EXISTS trg_v2_client_project_task_assignee_insert
BEFORE INSERT ON v2_client_project_tasks
WHEN NEW.assigned_to IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.assigned_to AND m.workspace_id=NEW.workspace_id AND m.status='active'
 ) THEN RAISE(ABORT,'task assignee must be an active workspace member') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_client_project_task_assignee_update
BEFORE UPDATE OF assigned_to,workspace_id ON v2_client_project_tasks
WHEN NEW.assigned_to IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.assigned_to AND m.workspace_id=NEW.workspace_id AND m.status='active'
 ) THEN RAISE(ABORT,'task assignee must be an active workspace member') END;
END;
UPDATE v2_module_registry
SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',
 integration_status='BLOCKED',
 test_evidence='Workspace-scoped client projects and delivery tasks UI/API; scripts/test-client-projects.mjs; migration 0013 FK, trigger and status constraints',
 updated_at=CURRENT_TIMESTAMP
WHERE module_key='client_project_manager';
