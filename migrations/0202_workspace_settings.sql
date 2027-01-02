PRAGMA foreign_keys = ON;

-- Workspace-scoped, typed configuration. Secrets are intentionally not accepted here.
CREATE TABLE IF NOT EXISTS v2_workspace_settings (
  workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
  setting_key TEXT NOT NULL CHECK(length(setting_key) BETWEEN 2 AND 80),
  setting_value_json TEXT NOT NULL,
  updated_by TEXT NOT NULL REFERENCES v2_users(id),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(workspace_id,setting_key)
);
CREATE INDEX IF NOT EXISTS idx_v2_workspace_settings_updated
  ON v2_workspace_settings(workspace_id,updated_at);

UPDATE v2_module_registry
SET status='IMPLEMENTED', frontend_status='IMPLEMENTED', backend_status='IMPLEMENTED', database_status='IMPLEMENTED',
    permission_status='IMPLEMENTED', integration_status='IMPLEMENTED',
    test_evidence='migrations/0202_workspace_settings.sql; functions/api/v2/system-settings.js; public/app.js; scripts/test-system-settings.mjs; scripts/test-settings-ui.mjs',
    updated_at=CURRENT_TIMESTAMP
WHERE module_key='system_settings';
