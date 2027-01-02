PRAGMA foreign_keys = ON;
-- Workspace-scoped rentable assets and bookings with overlap protection.
CREATE TABLE IF NOT EXISTS v2_rental_assets (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 asset_name TEXT NOT NULL,
 asset_code TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 daily_rate REAL NOT NULL DEFAULT 0 CHECK(daily_rate>=0),
 deposit_required REAL NOT NULL DEFAULT 0 CHECK(deposit_required>=0),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','maintenance','retired')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,asset_code)
);
CREATE TABLE IF NOT EXISTS v2_rental_bookings (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 asset_id TEXT NOT NULL REFERENCES v2_rental_assets(id),
 customer_id TEXT REFERENCES v2_customers(id),
 renter_name TEXT NOT NULL,
 renter_phone TEXT NOT NULL DEFAULT '',
 start_date TEXT NOT NULL,
 end_date TEXT NOT NULL,
 daily_rate REAL NOT NULL CHECK(daily_rate>=0),
 deposit_amount REAL NOT NULL DEFAULT 0 CHECK(deposit_amount>=0),
 status TEXT NOT NULL DEFAULT 'reserved' CHECK(status IN ('reserved','out','returned','cancelled')),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(end_date>=start_date)
);
CREATE INDEX IF NOT EXISTS idx_v2_rental_assets_workspace_status
 ON v2_rental_assets(workspace_id,status,asset_name);
CREATE INDEX IF NOT EXISTS idx_v2_rental_bookings_asset_dates
 ON v2_rental_bookings(workspace_id,asset_id,status,start_date,end_date);
CREATE TRIGGER IF NOT EXISTS trg_v2_rental_booking_guard
BEFORE INSERT ON v2_rental_bookings
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_rental_assets a WHERE a.id=NEW.asset_id AND a.workspace_id=NEW.workspace_id AND a.status='active'
 ) THEN RAISE(ABORT,'rental asset must be active in workspace') END;
 SELECT CASE WHEN NEW.customer_id IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM v2_customers c WHERE c.id=NEW.customer_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'rental customer must belong to workspace') END;
 SELECT CASE WHEN NEW.status IN ('reserved','out') AND EXISTS(
  SELECT 1 FROM v2_rental_bookings b
  WHERE b.asset_id=NEW.asset_id AND b.workspace_id=NEW.workspace_id AND b.status IN ('reserved','out')
   AND b.start_date<=NEW.end_date AND b.end_date>=NEW.start_date
 ) THEN RAISE(ABORT,'rental asset already booked for these dates') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_rental_booking_update_guard
BEFORE UPDATE OF asset_id,start_date,end_date,status ON v2_rental_bookings
WHEN NEW.status IN ('reserved','out')
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_rental_assets a WHERE a.id=NEW.asset_id AND a.workspace_id=NEW.workspace_id AND a.status='active'
 ) THEN RAISE(ABORT,'rental asset must be active in workspace') END;
 SELECT CASE WHEN EXISTS(
  SELECT 1 FROM v2_rental_bookings b
  WHERE b.id<>OLD.id AND b.asset_id=NEW.asset_id AND b.workspace_id=NEW.workspace_id AND b.status IN ('reserved','out')
   AND b.start_date<=NEW.end_date AND b.end_date>=NEW.start_date
 ) THEN RAISE(ABORT,'rental asset already booked for these dates') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Workspace-scoped rentable asset inventory and bookings with rates/deposits, customer link, lifecycle states, date validation, overlapping booking protection and scripts/test-rental-manager.mjs; migration 0129.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='rental_management';
