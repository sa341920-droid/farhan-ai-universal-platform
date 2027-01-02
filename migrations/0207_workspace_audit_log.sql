PRAGMA foreign_keys = ON;

-- Workspace-scoped audit stream. Legacy global audit rows are deliberately not copied,
-- because they do not carry a reliable workspace identifier.
CREATE TABLE IF NOT EXISTS v2_workspace_audit_log (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES v2_users(id),
  action TEXT NOT NULL CHECK(length(action) BETWEEN 1 AND 120),
  entity_type TEXT NOT NULL DEFAULT '' CHECK(length(entity_type) <= 120),
  entity_id TEXT NOT NULL DEFAULT '' CHECK(length(entity_id) <= 120),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_workspace_audit_log_timeline
  ON v2_workspace_audit_log(workspace_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_workspace_audit_log_action
  ON v2_workspace_audit_log(workspace_id,action,created_at DESC);

UPDATE v2_module_registry
SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IN PROGRESS',
 test_evidence='migrations/0207_workspace_audit_log.sql; functions/_v2/shared.js workspaceAudit; functions/api/v2/audit-log.js; owner/admin-only workspace-scoped history; scripts/test-audit-log.mjs. Historical global audit rows are excluded because they lack a trustworthy workspace key.',
 updated_at=CURRENT_TIMESTAMP
WHERE module_key='audit_log_manager';
