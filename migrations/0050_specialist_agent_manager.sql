PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_specialist_agents (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 agent_code TEXT NOT NULL, name TEXT NOT NULL, role_description TEXT NOT NULL DEFAULT '',
 system_prompt TEXT NOT NULL, capabilities_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(capabilities_json)),
 allowed_tools_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(allowed_tools_json)),
 model_policy_id TEXT, approval_required INTEGER NOT NULL DEFAULT 1 CHECK(approval_required IN (0,1)),
 safety_policy TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','paused','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id), updated_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,agent_code), UNIQUE(id,workspace_id),
 FOREIGN KEY(model_policy_id,workspace_id) REFERENCES v2_ai_model_routing_policies(id,workspace_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_specialist_agents_status ON v2_specialist_agents(workspace_id,status,name);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped specialist agent registry with system instructions, capabilities, allowlisted tool permissions, optional AI routing policy, approval/safety rules, lifecycle status, manager permissions, audit, UI and tests; migration 0050. Registry/configuration only; no agent execution runtime.',updated_at=CURRENT_TIMESTAMP WHERE module_key='specialist_agent_manager';
