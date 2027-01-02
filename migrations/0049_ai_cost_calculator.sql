PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_ai_cost_estimates (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 model_id TEXT NOT NULL, input_tokens INTEGER NOT NULL CHECK(input_tokens>=0),
 output_tokens INTEGER NOT NULL CHECK(output_tokens>=0), estimated_cost REAL CHECK(estimated_cost IS NULL OR estimated_cost>=0),
 currency TEXT NOT NULL DEFAULT 'USD' CHECK(length(currency)=3),
 cost_source TEXT NOT NULL DEFAULT 'unknown' CHECK(cost_source IN ('catalog','unknown')),
 created_by TEXT NOT NULL REFERENCES v2_users(id), notes TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(model_id,workspace_id) REFERENCES v2_ai_provider_models(id,workspace_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_ai_cost_estimates_history ON v2_ai_cost_estimates(workspace_id,created_at DESC,model_id);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped multi-model AI cost calculator using model catalog token rates, input/output token scenarios, unknown-rate safeguards, saved estimates and history, editor permissions, audit, UI and tests; migration 0049. Estimates only; no provider billing data.',updated_at=CURRENT_TIMESTAMP WHERE module_key='ai_cost_calculator';
