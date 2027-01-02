PRAGMA foreign_keys = ON;
-- Workspace-scoped newsletter subscribers and draft campaigns; no email is sent by this module.
CREATE TABLE IF NOT EXISTS v2_newsletter_subscribers (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 email TEXT NOT NULL,
 full_name TEXT NOT NULL DEFAULT '',
 source TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'subscribed' CHECK(status IN ('subscribed','unsubscribed')),
 subscribed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,email)
);
CREATE TABLE IF NOT EXISTS v2_newsletters (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 subject TEXT NOT NULL,
 preview_text TEXT NOT NULL DEFAULT '',
 body_text TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','archived')),
 scheduled_at TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_newsletter_subscribers_workspace_status
 ON v2_newsletter_subscribers(workspace_id,status,subscribed_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_newsletters_workspace_status
 ON v2_newsletters(workspace_id,status,updated_at DESC);
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped newsletter subscriber management and newsletter draft/approval/archive lifecycle, unique subscriber email and scripts/test-newsletter-manager.mjs; migration 0125. Email delivery, unsubscribe webhooks and provider integration are not performed.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='newsletter_manager';
