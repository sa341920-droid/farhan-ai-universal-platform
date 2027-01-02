PRAGMA foreign_keys = ON;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_ai_provider_id_workspace_usage ON v2_ai_provider_catalog(id,workspace_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_ai_model_id_workspace_usage ON v2_ai_provider_models(id,workspace_id);
CREATE TABLE IF NOT EXISTS v2_ai_usage_events (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 provider_id TEXT NOT NULL, model_id TEXT NOT NULL, request_id TEXT,
 task_type TEXT NOT NULL DEFAULT 'general', input_tokens INTEGER NOT NULL DEFAULT 0 CHECK(input_tokens>=0),
 output_tokens INTEGER NOT NULL DEFAULT 0 CHECK(output_tokens>=0), total_tokens INTEGER NOT NULL DEFAULT 0 CHECK(total_tokens>=0),
 cost REAL CHECK(cost IS NULL OR cost>=0), currency TEXT NOT NULL DEFAULT 'USD' CHECK(length(currency)=3),
 cost_source TEXT NOT NULL DEFAULT 'unknown' CHECK(cost_source IN ('catalog','unknown')),
 status TEXT NOT NULL DEFAULT 'succeeded' CHECK(status IN ('succeeded','failed')),
 duration_ms INTEGER CHECK(duration_ms IS NULL OR duration_ms>=0), error_code TEXT NOT NULL DEFAULT '',
 source TEXT NOT NULL DEFAULT 'manual' CHECK(source='manual'), notes TEXT NOT NULL DEFAULT '',
 recorded_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(provider_id,workspace_id) REFERENCES v2_ai_provider_catalog(id,workspace_id),
 FOREIGN KEY(model_id,workspace_id) REFERENCES v2_ai_provider_models(id,workspace_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_ai_usage_request ON v2_ai_usage_events(workspace_id,request_id) WHERE request_id IS NOT NULL AND request_id<>'';
CREATE INDEX IF NOT EXISTS idx_v2_ai_usage_history ON v2_ai_usage_events(workspace_id,created_at DESC,provider_id,model_id);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped manual AI usage events with provider/model validation, input/output tokens, status, latency, catalog-based cost calculation when rates are known, unknown-cost handling, provider/model summaries, role permissions, audit, UI and tests; migration 0048. No live provider instrumentation.',updated_at=CURRENT_TIMESTAMP WHERE module_key='ai_usage_tracker';
