PRAGMA foreign_keys = ON;
-- Workspace-scoped appointment scheduling. Additive only; existing customer records are untouched.
CREATE TABLE IF NOT EXISTS v2_appointments (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 customer_id TEXT NOT NULL REFERENCES v2_customers(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 start_at TEXT NOT NULL,
 end_at TEXT NOT NULL,
 location TEXT NOT NULL DEFAULT '',
 notes TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','completed','cancelled','no_show')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(end_at > start_at)
);
CREATE INDEX IF NOT EXISTS idx_v2_appointments_workspace_start
 ON v2_appointments(workspace_id,status,start_at);
CREATE INDEX IF NOT EXISTS idx_v2_appointments_customer
 ON v2_appointments(workspace_id,customer_id,start_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_appointments_workspace
BEFORE INSERT ON v2_appointments
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_customers c
  WHERE c.id=NEW.customer_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'appointment customer must belong to workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Workspace-scoped appointment create/list/status updates, customer isolation, ISO date validation, end-after-start database constraint, manager/editor permissions and scripts/test-appointments.mjs; migration 0106.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='appointment_scheduler';
