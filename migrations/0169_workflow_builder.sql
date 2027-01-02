PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_workflow_definitions (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 name TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 trigger_type TEXT NOT NULL CHECK(trigger_type IN ('manual','schedule','new_order','new_lead','new_comment','inventory_low','webhook')),
 workflow_json TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','enabled','paused')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_workflow_definitions_workspace_status ON v2_workflow_definitions(workspace_id,status,updated_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='WORKFLOW_DEFINITION_BUILDER_ONLY',test_evidence='Workspace-scoped workflow builder stores validated trigger/action/condition definitions with manager-only create and status controls. Safe allowlisted node types; no arbitrary code execution. Enabled means definition enabled only; no workflow runner is claimed. UI public/workflow-builder.html; API functions/api/v2/workflow-builder.js; tests scripts/test-workflow-builder.mjs; migration 0169.',updated_at=CURRENT_TIMESTAMP WHERE module_key='workflow_builder';
