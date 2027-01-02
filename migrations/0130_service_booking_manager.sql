PRAGMA foreign_keys = ON;
-- Add service catalogue and staff/service links to the existing appointment scheduler.
-- The existing v2_appointments table and API are intentionally left unchanged.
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
CREATE TABLE IF NOT EXISTS v2_appointment_services (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 appointment_id TEXT NOT NULL REFERENCES v2_appointments(id) ON DELETE CASCADE,
 service_id TEXT NOT NULL REFERENCES v2_bookable_services(id),
 price_snapshot REAL NOT NULL CHECK(price_snapshot>=0),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,appointment_id,service_id)
);
CREATE TABLE IF NOT EXISTS v2_appointment_staff_assignments (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 appointment_id TEXT NOT NULL REFERENCES v2_appointments(id) ON DELETE CASCADE,
 staff_user_id TEXT NOT NULL REFERENCES v2_users(id),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,appointment_id,staff_user_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_bookable_services_workspace
 ON v2_bookable_services(workspace_id,status,service_name);
CREATE INDEX IF NOT EXISTS idx_v2_appointment_services_appointment
 ON v2_appointment_services(workspace_id,appointment_id);
CREATE INDEX IF NOT EXISTS idx_v2_appointment_staff_user
 ON v2_appointment_staff_assignments(workspace_id,staff_user_id,appointment_id);
CREATE TRIGGER IF NOT EXISTS trg_v2_appointment_service_guard
BEFORE INSERT ON v2_appointment_services
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_appointments a JOIN v2_bookable_services s ON s.workspace_id=a.workspace_id
  WHERE a.id=NEW.appointment_id AND a.workspace_id=NEW.workspace_id
   AND s.id=NEW.service_id AND s.status='active'
 ) THEN RAISE(ABORT,'appointment and active service must belong to workspace') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_appointment_staff_guard
BEFORE INSERT ON v2_appointment_staff_assignments
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_appointments a WHERE a.id=NEW.appointment_id AND a.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'appointment must belong to workspace') END;
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.staff_user_id AND m.workspace_id=NEW.workspace_id AND m.status='active'
 ) THEN RAISE(ABORT,'staff must be active workspace member') END;
 SELECT CASE WHEN EXISTS(
  SELECT 1 FROM v2_appointment_staff_assignments sa
  JOIN v2_appointments existing ON existing.id=sa.appointment_id AND existing.workspace_id=sa.workspace_id
  JOIN v2_appointments requested ON requested.id=NEW.appointment_id AND requested.workspace_id=NEW.workspace_id
  WHERE sa.workspace_id=NEW.workspace_id AND sa.staff_user_id=NEW.staff_user_id
   AND existing.status='scheduled' AND requested.status='scheduled'
   AND existing.start_at<requested.end_at AND existing.end_at>requested.start_at
 ) THEN RAISE(ABORT,'staff member already has an overlapping appointment') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Enhanced existing appointment scheduler with a workspace service catalogue, appointment-service links, staff assignments, active membership checks and overlap protection; scripts/test-appointment-scheduler.mjs; migration 0130. Existing appointment schema/API preserved.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='appointment_scheduler';
