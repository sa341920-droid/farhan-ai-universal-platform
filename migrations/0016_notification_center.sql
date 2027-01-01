PRAGMA foreign_keys = ON;
-- Workspace-scoped in-app notifications. No email, SMS, WhatsApp or external delivery is performed.
CREATE TABLE IF NOT EXISTS v2_notifications (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES v2_users(id) ON DELETE CASCADE,
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 160),
 message TEXT NOT NULL DEFAULT '' CHECK(length(message) <= 3000),
 category TEXT NOT NULL DEFAULT 'general' CHECK(category IN ('general','task','project','lead','finance','security','system')),
 link TEXT,
 read_at TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_notifications_user_unread
 ON v2_notifications(workspace_id,user_id,read_at,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_notifications_workspace
 ON v2_notifications(workspace_id,created_at DESC);
UPDATE v2_module_registry
SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',integration_status='BLOCKED',permission_status='IMPLEMENTED',
 test_evidence='Workspace/user-scoped in-app notification CRUD (create self, list, read/unread); scripts/test-notifications.mjs; migration 0016; no external delivery connector configured',
 updated_at=CURRENT_TIMESTAMP
WHERE module_key='notification_center';
