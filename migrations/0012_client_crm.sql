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
