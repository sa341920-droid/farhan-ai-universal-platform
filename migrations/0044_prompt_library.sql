PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_prompt_templates (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 prompt_code TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'general',
 description TEXT NOT NULL DEFAULT '', prompt_body TEXT NOT NULL,
 variables_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(variables_json)),
 tags TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id), updated_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,prompt_code), UNIQUE(id,workspace_id)
);
CREATE TABLE IF NOT EXISTS v2_prompt_uses (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 prompt_id TEXT NOT NULL, variables_used_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(variables_used_json)),
 used_by TEXT NOT NULL REFERENCES v2_users(id), used_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(prompt_id,workspace_id) REFERENCES v2_prompt_templates(id,workspace_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_v2_prompt_templates_workspace ON v2_prompt_templates(workspace_id,status,category,name);
CREATE INDEX IF NOT EXISTS idx_v2_prompt_uses_history ON v2_prompt_uses(workspace_id,prompt_id,used_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped reusable prompt library with categories, tags, JSON variable schemas, placeholder validation, safe variable rendering, usage logs storing variable names only, manager permissions, audit, UI and tests; migration 0044. No AI provider invocation.',updated_at=CURRENT_TIMESTAMP WHERE module_key='prompt_library';
