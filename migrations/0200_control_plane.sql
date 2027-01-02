PRAGMA foreign_keys = ON;

-- Workspace-scoped operational controls. Additive only; no legacy tables are changed.
CREATE TABLE IF NOT EXISTS v2_workspace_emergency_stops (
  workspace_id TEXT PRIMARY KEY REFERENCES v2_workspaces(id) ON DELETE CASCADE,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  reason TEXT NOT NULL DEFAULT '',
  changed_by TEXT NOT NULL REFERENCES v2_users(id),
  changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS v2_workspace_feature_flags (
  workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL CHECK(length(feature_key) BETWEEN 2 AND 80),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  changed_by TEXT NOT NULL REFERENCES v2_users(id),
  changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(workspace_id, feature_key)
);

CREATE INDEX IF NOT EXISTS idx_v2_workspace_feature_flags_enabled
  ON v2_workspace_feature_flags(workspace_id, enabled);

-- Only mark the two modules implemented after their schema and API are included in this change.
UPDATE v2_module_registry
SET status='IN PROGRESS', frontend_status='IMPLEMENTED', backend_status='IMPLEMENTED',
    database_status='IMPLEMENTED', integration_status='IN PROGRESS',
    permission_status='IMPLEMENTED',
    test_evidence='migrations/0200_control_plane.sql; functions/api/v2/control-plane.js; public/app.js; scripts/test-control-plane.mjs; global enforcement and feature consumers pending',
    updated_at=CURRENT_TIMESTAMP
WHERE module_key IN ('emergency_stop','feature_enable_disable_manager');
