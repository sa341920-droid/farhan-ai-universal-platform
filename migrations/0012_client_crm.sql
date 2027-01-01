PRAGMA foreign_keys = ON;
-- Workspace-scoped client CRM foundation. Additive only; legacy ERP customers remain unchanged.
CREATE TABLE IF NOT EXISTS v2_clients (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 client_code TEXT,
 name TEXT NOT NULL,
 business_name TEXT,
 email TEXT,
 phone TEXT,
 country_code TEXT,
 status TEXT NOT NULL DEFAULT 'prospect' CHECK(status IN ('prospect','active','paused','closed')),
 notes TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_clients_workspace_code
 ON v2_clients(workspace_id,client_code) WHERE client_code IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_clients_workspace_email
 ON v2_clients(workspace_id,email) WHERE email IS NOT NULL AND email<>'';
CREATE INDEX IF NOT EXISTS idx_v2_clients_workspace_status
 ON v2_clients(workspace_id,status,created_at DESC);

-- Promote only the customer-record module; lead scoring, client portal and project delivery remain separate work.
UPDATE v2_module_registry
SET status='IMPLEMENTED',
    frontend_status='IMPLEMENTED',
    backend_status='IMPLEMENTED',
    database_status='IMPLEMENTED',
    integration_status='IMPLEMENTED',
    permission_status='IMPLEMENTED',
    test_evidence='Client CRM record CRUD UI/API; scripts/test-clients.mjs; migration 0012 workspace uniqueness constraints',
    updated_at=CURRENT_TIMESTAMP
WHERE module_key='customer_database';
