PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_proposals (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 client_id TEXT REFERENCES v2_clients(id) ON DELETE SET NULL,
 proposal_number TEXT NOT NULL,
 title TEXT NOT NULL CHECK(length(title)>0 AND length(title)<=180),
 summary TEXT NOT NULL DEFAULT '',
 line_items_json TEXT NOT NULL,
 subtotal REAL NOT NULL CHECK(subtotal>=0),
 discount REAL NOT NULL DEFAULT 0 CHECK(discount>=0),
 tax REAL NOT NULL DEFAULT 0 CHECK(tax>=0),
 total REAL NOT NULL CHECK(total>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 valid_until TEXT,
 terms TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','sent','accepted','rejected','expired')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 updated_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,proposal_number)
);
CREATE INDEX IF NOT EXISTS idx_v2_proposals_workspace_status ON v2_proposals(workspace_id,status,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_proposals_client_workspace_insert BEFORE INSERT ON v2_proposals WHEN NEW.client_id IS NOT NULL BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_clients c WHERE c.id=NEW.client_id AND c.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'proposal client must belong to workspace') END; END;
CREATE TRIGGER IF NOT EXISTS trg_v2_proposals_client_workspace_update BEFORE UPDATE OF client_id,workspace_id ON v2_proposals WHEN NEW.client_id IS NOT NULL BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_clients c WHERE c.id=NEW.client_id AND c.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'proposal client must belong to workspace') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped client proposals with validated line items and totals, discount/tax/currency/validity/terms, draft-sent-accepted-rejected-expired lifecycle, client ownership triggers, audit events, printable proposal UI and automated API tests; migration 0068. External email delivery and e-signatures are not included.',updated_at=CURRENT_TIMESTAMP WHERE module_key='proposal_generator';
