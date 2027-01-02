PRAGMA foreign_keys = ON;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_specialist_agents_id_workspace_runs ON v2_specialist_agents(id,workspace_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_agent_tasks_id_workspace_runs ON v2_agent_tasks(id,workspace_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_ai_models_id_workspace_runs ON v2_ai_provider_models(id,workspace_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_prompt_templates_id_workspace_runs ON v2_prompt_templates(id,workspace_id);
CREATE TABLE IF NOT EXISTS v2_agent_execution_runs (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 agent_id TEXT NOT NULL, task_id TEXT, model_id TEXT, prompt_id TEXT,
 run_type TEXT NOT NULL DEFAULT 'manual' CHECK(run_type IN ('manual','scheduled','task')),
 status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','in_progress','completed','failed','cancelled')),
 input_reference TEXT NOT NULL DEFAULT '', output_reference TEXT NOT NULL DEFAULT '',
 input_tokens INTEGER NOT NULL DEFAULT 0 CHECK(input_tokens>=0), output_tokens INTEGER NOT NULL DEFAULT 0 CHECK(output_tokens>=0),
 estimated_cost REAL CHECK(estimated_cost IS NULL OR estimated_cost>=0), currency TEXT NOT NULL DEFAULT 'USD' CHECK(length(currency)=3),
 error_message TEXT NOT NULL DEFAULT '', initiated_by TEXT NOT NULL REFERENCES v2_users(id),
 started_at TEXT, completed_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(agent_id,workspace_id) REFERENCES v2_specialist_agents(id,workspace_id),
 FOREIGN KEY(task_id,workspace_id) REFERENCES v2_agent_tasks(id,workspace_id),
 FOREIGN KEY(model_id,workspace_id) REFERENCES v2_ai_provider_models(id,workspace_id),
 FOREIGN KEY(prompt_id,workspace_id) REFERENCES v2_prompt_templates(id,workspace_id)
);
CREATE TABLE IF NOT EXISTS v2_agent_execution_events (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 run_id TEXT NOT NULL, event_type TEXT NOT NULL, details TEXT NOT NULL DEFAULT '',
 actor_id TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(run_id,workspace_id) REFERENCES v2_agent_execution_runs(id,workspace_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_v2_agent_execution_runs ON v2_agent_execution_runs(workspace_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_agent_execution_events ON v2_agent_execution_events(workspace_id,run_id,created_at);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped agent execution run records with execute-grant checks, optional task/model/prompt links, queued/in-progress/completed/failed/cancelled lifecycle, input/output references, manual token/cost metadata, event history, audit, UI and tests; migration 0054. Run records only; no agent runtime/provider execution.',updated_at=CURRENT_TIMESTAMP WHERE module_key='agent_execution_history';
