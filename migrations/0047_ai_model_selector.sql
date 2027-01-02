PRAGMA foreign_keys = ON;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_ai_models_id_workspace ON v2_ai_provider_models(id,workspace_id);
CREATE TABLE IF NOT EXISTS v2_ai_model_routing_policies (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 policy_code TEXT NOT NULL, name TEXT NOT NULL, task_type TEXT NOT NULL,
 required_capabilities_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(required_capabilities_json)),
 preferred_model_id TEXT, free_tier_only INTEGER NOT NULL DEFAULT 0 CHECK(free_tier_only IN (0,1)),
 max_input_cost_per_million REAL CHECK(max_input_cost_per_million IS NULL OR max_input_cost_per_million>=0),
 max_output_cost_per_million REAL CHECK(max_output_cost_per_million IS NULL OR max_output_cost_per_million>=0),
 fallback_enabled INTEGER NOT NULL DEFAULT 1 CHECK(fallback_enabled IN (0,1)),
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)), created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,policy_code), UNIQUE(id,workspace_id),
 FOREIGN KEY(preferred_model_id,workspace_id) REFERENCES v2_ai_provider_models(id,workspace_id)
);
CREATE TABLE IF NOT EXISTS v2_ai_model_selection_logs (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 policy_id TEXT NOT NULL, selected_model_id TEXT, required_capabilities_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(required_capabilities_json)),
 fallback_used INTEGER NOT NULL DEFAULT 0 CHECK(fallback_used IN (0,1)), reason TEXT NOT NULL DEFAULT '',
 selected_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(policy_id,workspace_id) REFERENCES v2_ai_model_routing_policies(id,workspace_id),
 FOREIGN KEY(selected_model_id,workspace_id) REFERENCES v2_ai_provider_models(id,workspace_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_ai_routing_policies ON v2_ai_model_routing_policies(workspace_id,enabled,task_type);
CREATE INDEX IF NOT EXISTS idx_v2_ai_selection_history ON v2_ai_model_selection_logs(workspace_id,policy_id,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped deterministic AI model selection policies, capability/free-tier/cost filters, preferred model and fallback priority, selection history, provider credential-reference readiness checks, manager permissions, audit, UI and tests; migration 0047. Selects a candidate only; does not invoke provider APIs.',updated_at=CURRENT_TIMESTAMP WHERE module_key='ai_model_selector';
