PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_staff_shifts (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 employee_user_id TEXT NOT NULL REFERENCES v2_users(id) ON DELETE CASCADE,
 shift_date TEXT NOT NULL CHECK(length(shift_date)=10 AND shift_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
 starts_at TEXT NOT NULL CHECK(length(starts_at)=5 AND starts_at GLOB '[0-2][0-9]:[0-5][0-9]'),
 ends_at TEXT NOT NULL CHECK(length(ends_at)=5 AND ends_at GLOB '[0-2][0-9]:[0-5][0-9]' AND ends_at>starts_at),
 break_minutes INTEGER NOT NULL DEFAULT 0 CHECK(break_minutes BETWEEN 0 AND 480),
 status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','confirmed','cancelled','completed')),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_staff_shifts_workspace_date ON v2_staff_shifts(workspace_id,shift_date,status);
CREATE INDEX IF NOT EXISTS idx_v2_staff_shifts_employee_date ON v2_staff_shifts(workspace_id,employee_user_id,shift_date);
CREATE TRIGGER IF NOT EXISTS trg_v2_staff_shift_member_insert BEFORE INSERT ON v2_staff_shifts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.employee_user_id AND m.workspace_id=NEW.workspace_id AND m.status='active') THEN RAISE(ABORT,'shift employee must be active workspace member') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM v2_staff_shifts s WHERE s.workspace_id=NEW.workspace_id AND s.employee_user_id=NEW.employee_user_id AND s.shift_date=NEW.shift_date AND s.status<>'cancelled' AND NEW.status<>'cancelled' AND NEW.starts_at<s.ends_at AND NEW.ends_at>s.starts_at) THEN RAISE(ABORT,'staff shifts cannot overlap') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_staff_shift_member_update BEFORE UPDATE OF employee_user_id,workspace_id,shift_date,starts_at,ends_at,status ON v2_staff_shifts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.employee_user_id AND m.workspace_id=NEW.workspace_id AND m.status='active') THEN RAISE(ABORT,'shift employee must be active workspace member') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM v2_staff_shifts s WHERE s.id<>NEW.id AND s.workspace_id=NEW.workspace_id AND s.employee_user_id=NEW.employee_user_id AND s.shift_date=NEW.shift_date AND s.status<>'cancelled' AND NEW.status<>'cancelled' AND NEW.starts_at<s.ends_at AND NEW.ends_at>s.starts_at) THEN RAISE(ABORT,'staff shifts cannot overlap') END;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped staff shift scheduling with employee, date, start/end, break, notes and scheduled/confirmed/cancelled/completed states; active-member and overlap-prevention triggers, manager create/update and employee read scope, UI and tests; migration 0094. No payroll automation.',updated_at=CURRENT_TIMESTAMP WHERE module_key='staff_shift_scheduler';
