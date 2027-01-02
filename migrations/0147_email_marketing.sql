PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_email_marketing_campaigns (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 campaign_name TEXT NOT NULL,
 subject TEXT NOT NULL,
 preview_text TEXT NOT NULL DEFAULT '',
 body_text TEXT NOT NULL,
 audience_segment TEXT NOT NULL DEFAULT 'all_subscribed',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','archived')),
 scheduled_at TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_email_marketing_workspace_status
 ON v2_email_marketing_campaigns(workspace_id,status,updated_at DESC);
UPDATE v2_module_registry
 SET status='IMPLEMENTED',
     frontend_status='IMPLEMENTED',
     backend_status='IMPLEMENTED',
     database_status='IMPLEMENTED',
     permission_status='IMPLEMENTED',
     integration_status='DRAFTS_ONLY_NO_DELIVERY',
     test_evidence='Workspace-scoped email campaign drafts with subject, preview text, body, audience segment, optional schedule and manager approval/archive lifecycle. No SMTP/provider sending or delivery analytics is claimed. UI public/email-marketing.html; API functions/api/v2/email-marketing.js; tests scripts/test-email-marketing.mjs; migration 0147.',
     updated_at=CURRENT_TIMESTAMP
 WHERE module_key='email_marketing';
