PRAGMA foreign_keys = ON;
ALTER TABLE v2_prompt_templates ADD COLUMN current_version_number INTEGER NOT NULL DEFAULT 1;
CREATE TABLE IF NOT EXISTS v2_prompt_versions (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 prompt_id TEXT NOT NULL, version_number INTEGER NOT NULL CHECK(version_number>0),
 name TEXT NOT NULL, category TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
 prompt_body TEXT NOT NULL, variables_json TEXT NOT NULL CHECK(json_valid(variables_json)),
 tags TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(workspace_id,prompt_id,version_number),
 FOREIGN KEY(prompt_id,workspace_id) REFERENCES v2_prompt_templates(id,workspace_id) ON DELETE CASCADE
);
INSERT INTO v2_prompt_versions(id,workspace_id,prompt_id,version_number,name,category,description,prompt_body,variables_json,tags,created_by)
SELECT lower(hex(randomblob(16))),workspace_id,id,1,name,category,description,prompt_body,variables_json,tags,updated_by FROM v2_prompt_templates;
CREATE INDEX IF NOT EXISTS idx_v2_prompt_versions_history ON v2_prompt_versions(workspace_id,prompt_id,version_number DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped immutable prompt version history, automatic version numbering, migration of existing prompts to v1, safe version restoration creates a new version, manager permissions, audit, UI and tests; migration 0045. No AI provider call.',updated_at=CURRENT_TIMESTAMP WHERE module_key='prompt_version_manager';
