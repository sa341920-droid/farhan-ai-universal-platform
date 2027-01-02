PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_equipment_assets (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 asset_name TEXT NOT NULL CHECK(length(asset_name) BETWEEN 2 AND 160),
 category TEXT NOT NULL DEFAULT '',
 serial_number TEXT NOT NULL DEFAULT '',
 location TEXT NOT NULL DEFAULT '',
 purchase_date TEXT,
 warranty_end_date TEXT,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','maintenance','retired')),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_equipment_serial ON v2_equipment_assets(workspace_id,serial_number) WHERE serial_number<>'';
CREATE INDEX IF NOT EXISTS idx_v2_equipment_workspace_status ON v2_equipment_assets(workspace_id,status,asset_name);
CREATE TABLE IF NOT EXISTS v2_equipment_maintenance_logs (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 asset_id TEXT NOT NULL REFERENCES v2_equipment_assets(id) ON DELETE CASCADE,
 maintenance_type TEXT NOT NULL CHECK(maintenance_type IN ('preventive','repair','inspection','calibration','other')),
 description TEXT NOT NULL CHECK(length(description)>=3 AND length(description)<=1500),
 vendor_name TEXT NOT NULL DEFAULT '',
 maintenance_date TEXT NOT NULL,
 next_due_date TEXT,
 cost REAL NOT NULL DEFAULT 0 CHECK(cost>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','completed','cancelled')),
 performed_by TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_equipment_logs_asset ON v2_equipment_maintenance_logs(workspace_id,asset_id,maintenance_date DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_equipment_log_workspace BEFORE INSERT ON v2_equipment_maintenance_logs BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_equipment_assets a WHERE a.id=NEW.asset_id AND a.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'maintenance asset must belong to workspace') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped equipment register with serial/warranty/location/status and maintenance history for preventive, repair, inspection and calibration; manager asset/log controls, currency costs, workspace trigger, UI and automated tests; migration 0096. No external service-provider booking.',updated_at=CURRENT_TIMESTAMP WHERE module_key='equipment_maintenance_manager';
