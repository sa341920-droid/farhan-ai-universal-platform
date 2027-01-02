PRAGMA foreign_keys = ON;
-- Workspace-scoped customer follow-ups. Additive only; existing customer and order rows are untouched.
CREATE TABLE IF NOT EXISTS v2_customer_followups (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 customer_id TEXT NOT NULL REFERENCES v2_customers(id) ON DELETE CASCADE,
 followup_type TEXT NOT NULL CHECK(followup_type IN ('call','whatsapp','email','visit','other')),
 subject TEXT NOT NULL,
 notes TEXT NOT NULL DEFAULT '',
 due_at TEXT,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','completed','cancelled')),
 completed_at TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_customer_followups_workspace_due
 ON v2_customer_followups(workspace_id,status,due_at,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_customer_followups_customer
 ON v2_customer_followups(workspace_id,customer_id,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_customer_followups_workspace
BEFORE INSERT ON v2_customer_followups
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_customers c
  WHERE c.id=NEW.customer_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'follow-up customer must belong to workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',
 integration_status='BLOCKED',
 test_evidence='Workspace-scoped customer follow-up CRUD, due dates, status completion/cancellation, customer isolation and role checks; migration 0105 and scripts/test-customer-followups.mjs. External WhatsApp/email sending is not included.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='customer_followup_manager';
