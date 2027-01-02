PRAGMA foreign_keys = ON;
-- Workspace-scoped bookable services and appointments. Legacy service-bookings tables remain untouched.
CREATE TABLE IF NOT EXISTS v2_bookable_services (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 service_name TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK(duration_minutes BETWEEN 5 AND 1440),
 price REAL NOT NULL DEFAULT 0 CHECK(price>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,service_name)
);
CREATE TABLE IF NOT EXISTS v2_appointments (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 service_id TEXT NOT NULL REFERENCES v2_bookable_services(id),
 customer_id TEXT REFERENCES v2_customers(id),
 customer_name TEXT NOT NULL,
 customer_phone TEXT NOT NULL DEFAULT '',
 start_at TEXT NOT NULL,
 end_at TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','confirmed','completed','cancelled','no_show')),
 assigned_to TEXT REFERENCES v2_users(id),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(end_at>start_at)
);
CREATE INDEX IF NOT EXISTS idx_v2_bookable_services_workspace
 ON v2_bookable_services(workspace_id,status,service_name);
CREATE INDEX IF NOT EXISTS idx_v2_appointments_workspace_start
 ON v2_appointments(workspace_id,start_at,status);
CREATE TRIGGER IF NOT EXISTS trg_v2_appointment_guard
BEFORE INSERT ON v2_appointments
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_bookable_services s WHERE s.id=NEW.service_id AND s.workspace_id=NEW.workspace_id AND s.status='active'
 ) THEN RAISE(ABORT,'service must be active in workspace') END;
 SELECT CASE WHEN NEW.customer_id IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM v2_customers c WHERE c.id=NEW.customer_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'appointment customer must belong to workspace') END;
 SELECT CASE WHEN NEW.assigned_to IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.assigned_to AND m.workspace_id=NEW.workspace_id AND m.status='active'
 ) THEN RAISE(ABORT,'appointment assignee must be active workspace member') END;
 SELECT CASE WHEN NEW.assigned_to IS NOT NULL AND NEW.status IN ('requested','confirmed') AND EXISTS(
  SELECT 1 FROM v2_appointments b WHERE b.workspace_id=NEW.workspace_id AND b.assigned_to=NEW.assigned_to
   AND b.status IN ('requested','confirmed') AND b.start_at<NEW.end_at AND b.end_at>NEW.start_at
 ) THEN RAISE(ABORT,'staff member already has an overlapping appointment') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_appointment_update_guard
BEFORE UPDATE OF service_id,start_at,end_at,status,assigned_to ON v2_appointments
WHEN NEW.status IN ('requested','confirmed')
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_bookable_services s WHERE s.id=NEW.service_id AND s.workspace_id=NEW.workspace_id AND s.status='active'
 ) THEN RAISE(ABORT,'service must be active in workspace') END;
 SELECT CASE WHEN NEW.assigned_to IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.assigned_to AND m.workspace_id=NEW.workspace_id AND m.status='active'
 ) THEN RAISE(ABORT,'appointment assignee must be active workspace member') END;
 SELECT CASE WHEN NEW.assigned_to IS NOT NULL AND EXISTS(
  SELECT 1 FROM v2_appointments b WHERE b.id<>OLD.id AND b.workspace_id=NEW.workspace_id AND b.assigned_to=NEW.assigned_to
   AND b.status IN ('requested','confirmed') AND b.start_at<NEW.end_at AND b.end_at>NEW.start_at
 ) THEN RAISE(ABORT,'staff member already has an overlapping appointment') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Workspace-scoped service catalogue and appointment scheduling, duration/price validation, active service/staff/customer checks, staff overlap guards and scripts/test-appointment-scheduler.mjs; migration 0130. Existing service-bookings API and tables remain unchanged.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='appointment_scheduler';
