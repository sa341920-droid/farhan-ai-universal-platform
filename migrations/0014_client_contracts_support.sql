PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_client_contracts (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 client_id TEXT NOT NULL REFERENCES v2_clients(id) ON DELETE RESTRICT, contract_number TEXT,
 title TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','sent','active','expired','terminated')),
 start_date TEXT, end_date TEXT, renewal_date TEXT, contract_value REAL NOT NULL DEFAULT 0 CHECK(contract_value>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3), terms_summary TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_client_contracts_workspace_number ON v2_client_contracts(workspace_id,contract_number) WHERE contract_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_v2_client_contracts_workspace_status ON v2_client_contracts(workspace_id,status,end_date);
CREATE TRIGGER IF NOT EXISTS trg_v2_client_contracts_client_workspace_insert BEFORE INSERT ON v2_client_contracts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_clients c WHERE c.id=NEW.client_id AND c.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'contract client must belong to workspace') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_client_contracts_client_workspace_update BEFORE UPDATE OF client_id,workspace_id ON v2_client_contracts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_clients c WHERE c.id=NEW.client_id AND c.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'contract client must belong to workspace') END;
END;
CREATE TABLE IF NOT EXISTS v2_support_tickets (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 client_id TEXT REFERENCES v2_clients(id) ON DELETE SET NULL, project_id TEXT, ticket_number TEXT,
 subject TEXT NOT NULL, description TEXT, category TEXT NOT NULL DEFAULT 'general',
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','waiting_customer','resolved','closed')),
 priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),
 assigned_to TEXT REFERENCES v2_users(id) ON DELETE SET NULL, created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(project_id,workspace_id) REFERENCES v2_client_projects(id,workspace_id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_support_tickets_workspace_number ON v2_support_tickets(workspace_id,ticket_number) WHERE ticket_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_v2_support_tickets_workspace_status ON v2_support_tickets(workspace_id,status,priority,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_support_ticket_client_workspace_insert BEFORE INSERT ON v2_support_tickets BEGIN
 SELECT CASE WHEN NEW.client_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM v2_clients c WHERE c.id=NEW.client_id AND c.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'ticket client must belong to workspace') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_support_ticket_assignee_insert BEFORE INSERT ON v2_support_tickets WHEN NEW.assigned_to IS NOT NULL BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.assigned_to AND m.workspace_id=NEW.workspace_id AND m.status='active') THEN RAISE(ABORT,'ticket assignee must be active workspace member') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_support_ticket_assignee_update BEFORE UPDATE OF assigned_to,workspace_id ON v2_support_tickets WHEN NEW.assigned_to IS NOT NULL BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.assigned_to AND m.workspace_id=NEW.workspace_id AND m.status='active') THEN RAISE(ABORT,'ticket assignee must be active workspace member') END;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped contract register UI/API and SQL constraints; scripts/test-client-operations.mjs' WHERE module_key='client_contract_register';
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped support ticket CRUD UI/API and assignee isolation; scripts/test-client-operations.mjs' WHERE module_key='customer_support_desk';
