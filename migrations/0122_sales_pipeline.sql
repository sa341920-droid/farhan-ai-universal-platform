PRAGMA foreign_keys = ON;
-- Workspace-scoped sales lead pipeline with optional customer and staff ownership.
CREATE TABLE IF NOT EXISTS v2_sales_leads (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 customer_id TEXT REFERENCES v2_customers(id) ON DELETE SET NULL,
 contact_name TEXT NOT NULL,
 company TEXT NOT NULL DEFAULT '',
 email TEXT NOT NULL DEFAULT '',
 phone TEXT NOT NULL DEFAULT '',
 source TEXT NOT NULL DEFAULT '',
 stage TEXT NOT NULL DEFAULT 'lead' CHECK(stage IN ('lead','contacted','qualified','proposal','negotiation','won','lost')),
 estimated_value REAL NOT NULL DEFAULT 0 CHECK(estimated_value>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 assigned_to TEXT REFERENCES v2_users(id),
 next_followup_at TEXT,
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_sales_leads_workspace_stage
 ON v2_sales_leads(workspace_id,stage,updated_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_sales_lead_workspace
BEFORE INSERT ON v2_sales_leads
BEGIN
 SELECT CASE WHEN NEW.customer_id IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM v2_customers c WHERE c.id=NEW.customer_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'sales lead customer must belong to workspace') END;
 SELECT CASE WHEN NEW.assigned_to IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.assigned_to AND m.workspace_id=NEW.workspace_id AND m.status='active'
 ) THEN RAISE(ABORT,'sales lead assignee must be active workspace member') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Workspace-scoped sales leads, pipeline stages, estimated value, source, follow-up date, customer link, active workspace assignee guard and scripts/test-sales-pipeline.mjs; migration 0122.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='sales_pipeline';
