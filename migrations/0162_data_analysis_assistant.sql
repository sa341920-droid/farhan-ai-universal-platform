PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_data_analysis_reports (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 row_count INTEGER NOT NULL CHECK(row_count BETWEEN 1 AND 500),
 column_count INTEGER NOT NULL CHECK(column_count BETWEEN 1 AND 30),
 analysis_json TEXT NOT NULL,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_data_analysis_reports_workspace_created ON v2_data_analysis_reports(workspace_id,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='LOCAL_DESCRIPTIVE_STATISTICS',test_evidence='Workspace-scoped JSON dataset analyzer supports up to 500 rows and 30 columns; computes missing/unique counts, categorical frequencies, numeric min/max/sum/mean/median/population standard deviation. Persists aggregate statistics only, not raw rows. UI public/data-analysis-assistant.html; API functions/api/v2/data-analysis-assistant.js; tests scripts/test-data-analysis-assistant.mjs; migration 0162.',updated_at=CURRENT_TIMESTAMP WHERE module_key='data_analysis_assistant';
