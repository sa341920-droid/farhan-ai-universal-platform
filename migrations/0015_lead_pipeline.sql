PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_leads (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 name TEXT NOT NULL,
 business_name TEXT,
 email TEXT,
 phone TEXT,
 source TEXT NOT NULL DEFAULT 'other',
 service_interest TEXT,
 status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','qualified','proposal','won','lost')),
 estimated_value REAL NOT NULL DEFAULT 0 CHECK(estimated_value>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 next_follow_up TEXT,
 notes TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_leads_workspace_email ON v2_leads(workspace_id,email) WHERE email IS NOT NULL AND email<>'';
CREATE INDEX IF NOT EXISTS idx_v2_leads_workspace_status ON v2_leads(workspace_id,status,next_follow_up,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped lead pipeline UI/API, lifecycle validation and SQLite constraints; scripts/test-leads.mjs'
WHERE module_key='crm_and_lead_manager';
