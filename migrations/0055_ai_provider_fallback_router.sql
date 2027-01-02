PRAGMA foreign_keys = ON;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_ai_models_id_workspace_fallback ON v2_ai_provider_models(id,workspace_id);
CREATE TABLE IF NOT EXISTS v2_ai_fallback_rules (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 rule_code TEXT NOT NULL, name TEXT NOT NULL, primary_model_id TEXT NOT NULL,
 fallback_model_ids_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(fallback_model_ids_json)),
 max_attempts INTEGER NOT NULL DEFAULT 3 CHECK(max_attempts BETWEEN 1 AND 20),
 retry_on_errors_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(retry_on_errors_json)),
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(workspace_id,rule_code), UNIQUE(id,workspace_id),
 FOREIGN KEY(primary_model_id,workspace_id) REFERENCES v2_ai_provider_models(id,workspace_id)
);
CREATE TABLE IF NOT EXISTS v2_ai_fallback_attempts (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 rule_id TEXT NOT NULL, request_id TEXT NOT NULL, attempt_no INTEGER NOT NULL CHECK(attempt_no BETWEEN 1 AND 20),
 model_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','succeeded','failed')),
 error_code TEXT NOT NULL DEFAULT '', latency_ms INTEGER CHECK(latency_ms IS NULL OR latency_ms>=0),
 created_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,rule_id,request_id,attempt_no),
 FOREIGN KEY(rule_id,workspace_id) REFERENCES v2_ai_fallback_rules(id,workspace_id),
 FOREIGN KEY(model_id,workspace_id) REFERENCES v2_ai_provider_models(id,workspace_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_ai_fallback_rules ON v2_ai_fallback_rules(workspace_id,enabled,name);
CREATE INDEX IF NOT EXISTS idx_v2_ai_fallback_attempts ON v2_ai_fallback_attempts(workspace_id,rule_id,request_id,attempt_no);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped provider fallback rules with primary/ordered fallback models, max attempts, retryable error codes, request-scoped attempt history and deterministic next-model routing, credential-readiness filtering, manager permissions, audit, UI and tests; migration 0055. Route planning only; no provider API calls.',updated_at=CURRENT_TIMESTAMP WHERE module_key='ai_provider_fallback_router';
