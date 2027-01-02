PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_staff_attendance (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 employee_user_id TEXT NOT NULL REFERENCES v2_users(id) ON DELETE CASCADE,
 work_date TEXT NOT NULL CHECK(length(work_date)=10 AND work_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
 status TEXT NOT NULL DEFAULT 'present' CHECK(status IN ('present','absent','leave')),
 check_in_at TEXT,
 check_out_at TEXT,
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 updated_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(check_out_at IS NULL OR check_in_at IS NOT NULL),
 CHECK(check_out_at IS NULL OR check_out_at >= check_in_at)
);
CREATE INDEX IF NOT EXISTS idx_v2_staff_attendance_workspace_date ON v2_staff_attendance(workspace_id,work_date DESC);
CREATE INDEX IF NOT EXISTS idx_v2_staff_attendance_employee_date ON v2_staff_attendance(workspace_id,employee_user_id,work_date DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_staff_attendance_one_open_shift ON v2_staff_attendance(workspace_id,employee_user_id) WHERE status='present' AND check_out_at IS NULL;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped staff attendance with employee self check-in/out, manager attendance listing and manual absence/leave records, workspace membership checks, audit events, responsive UI and automated API tests; migration 0057. No external biometric, GPS or payroll integration.',updated_at=CURRENT_TIMESTAMP WHERE module_key='staff_and_attendance_manager';