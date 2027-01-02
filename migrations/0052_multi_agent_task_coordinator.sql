PRAGMA foreign_keys = ON;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_specialist_agents_id_workspace_tasks ON v2_specialist_agents(id,workspace_id);
CREATE TABLE IF NOT EXISTS v2_agent_tasks (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 task_code TEXT NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
 priority INTEGER NOT NULL DEFAULT 5 CHECK(priority BETWEEN 1 AND 10),
 status TEXT NOT NULL DEFAULT 'awaiting_approval' CHECK(status IN ('awaiting_approval','planned','in_progress','completed','failed','cancelled')),
 approval_required INTEGER NOT NULL DEFAULT 1 CHECK(approval_required IN (0,1)),
 approved_by TEXT REFERENCES v2_users(id), approved_at TEXT, due_at TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id), updated_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,task_code), UNIQUE(id,workspace_id)
);
CREATE TABLE IF NOT EXISTS v2_agent_task_steps (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 task_id TEXT NOT NULL, step_no INTEGER NOT NULL CHECK(step_no BETWEEN 1 AND 20),
 agent_id TEXT NOT NULL, instructions TEXT NOT NULL, input_reference TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in_progress','completed','failed','skipped')),
 output_reference TEXT NOT NULL DEFAULT '', error_message TEXT NOT NULL DEFAULT '',
 started_at TEXT, completed_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,task_id,step_no), UNIQUE(id,workspace_id),
 FOREIGN KEY(task_id,workspace_id) REFERENCES v2_agent_tasks(id,workspace_id) ON DELETE CASCADE,
 FOREIGN KEY(agent_id,workspace_id) REFERENCES v2_specialist_agents(id,workspace_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_agent_tasks_status ON v2_agent_tasks(workspace_id,status,priority DESC,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_agent_task_steps ON v2_agent_task_steps(workspace_id,task_id,step_no);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_agent_one_running_step ON v2_agent_task_steps(workspace_id,task_id) WHERE status='in_progress';
CREATE TRIGGER IF NOT EXISTS trg_v2_agent_task_step_active_agent BEFORE INSERT ON v2_agent_task_steps
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_specialist_agents a WHERE a.id=NEW.agent_id AND a.workspace_id=NEW.workspace_id AND a.status='active') THEN RAISE(ABORT,'active specialist agent in same workspace required') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped multi-agent task plans with up to 20 sequential agent steps, approval gate, active-agent/workspace checks, guarded start/complete/fail/retry/cancel lifecycle, output references, manager/editor permissions, audit, UI and tests; migration 0052. Coordination records only; no agent runtime execution.',updated_at=CURRENT_TIMESTAMP WHERE module_key='multi_agent_task_coordinator';
