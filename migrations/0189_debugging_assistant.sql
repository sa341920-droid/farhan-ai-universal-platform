PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_debug_reports (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 summary TEXT NOT NULL,
 environment TEXT NOT NULL DEFAULT 'unknown',
 error_excerpt TEXT NOT NULL,
 diagnostics_json TEXT NOT NULL,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_debug_reports_workspace_created ON v2_debug_reports(workspace_id,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='RULE_BASED_ERROR_DIAGNOSTICS',test_evidence='Workspace-scoped diagnostic assistant classifies common auth, HTTP, JS, network, SQL, CORS, rate-limit, timeout and build errors; redacts common secret patterns before storing sanitized excerpts and recommendations. Rule-based only; no code execution or automatic fix. UI public/debugging-assistant.html; API functions/api/v2/debugging-assistant.js; tests scripts/test-debugging-assistant.mjs; migration 0189.',updated_at=CURRENT_TIMESTAMP WHERE module_key='debugging_assistant';
