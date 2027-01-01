PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_service_bookings (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 booking_number TEXT NOT NULL,
 client_id TEXT REFERENCES v2_clients(id) ON DELETE RESTRICT,
 client_name TEXT NOT NULL,
 service_name TEXT NOT NULL CHECK(length(service_name) BETWEEN 1 AND 160),
 booking_date TEXT NOT NULL,
 start_time TEXT NOT NULL,
 duration_minutes INTEGER NOT NULL CHECK(duration_minutes BETWEEN 15 AND 1440),
 price REAL NOT NULL DEFAULT 0 CHECK(price>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','confirmed','in_progress','completed','cancelled','no_show')),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,booking_number)
);
CREATE INDEX IF NOT EXISTS idx_v2_service_bookings_date ON v2_service_bookings(workspace_id,booking_date,start_time);
CREATE INDEX IF NOT EXISTS idx_v2_service_bookings_status ON v2_service_bookings(workspace_id,status,booking_date);
CREATE TRIGGER IF NOT EXISTS trg_v2_service_booking_client_workspace_insert
BEFORE INSERT ON v2_service_bookings WHEN NEW.client_id IS NOT NULL
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_clients c WHERE c.id=NEW.client_id AND c.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'client must belong to booking workspace') END; END;
CREATE TRIGGER IF NOT EXISTS trg_v2_service_booking_client_workspace_update
BEFORE UPDATE OF client_id,workspace_id ON v2_service_bookings WHEN NEW.client_id IS NOT NULL
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_clients c WHERE c.id=NEW.client_id AND c.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'client must belong to booking workspace') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped service booking register with client ownership triggers, schedule validation, price and guarded lifecycle; scripts/test-bookings.mjs; migration 0023; no external calendar or payment gateway connected',updated_at=CURRENT_TIMESTAMP WHERE module_key='service_booking_manager';
