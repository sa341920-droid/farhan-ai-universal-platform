PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_staff_leave_requests (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 employee_user_id TEXT NOT NULL REFERENCES v2_users(id) ON DELETE CASCADE,
 leave_type TEXT NOT NULL CHECK(leave_type IN ('annual','sick','unpaid','personal','other')),
 start_date TEXT NOT NULL,
 end_date TEXT NOT NULL,
 leave_days INTEGER NOT NULL CHECK(leave_days BETWEEN 1 AND 60),
 reason TEXT NOT NULL CHECK(length(reason)>=5 AND length(reason)<=1500),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','cancelled')),
 reviewed_by TEXT REFERENCES v2_users(id),
 review_note TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(start_date<=end_date)
);
CREATE INDEX IF NOT EXISTS idx_v2_staff_leave_workspace_status ON v2_staff_leave_requests(workspace_id,status,start_date);
CREATE INDEX IF NOT EXISTS idx_v2_staff_leave_employee_date ON v2_staff_leave_requests(workspace_id,employee_user_id,start_date,end_date);
CREATE TRIGGER IF NOT EXISTS trg_v2_staff_leave_member_insert BEFORE INSERT ON v2_staff_leave_requests BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.employee_user_id AND m.workspace_id=NEW.workspace_id AND m.status='active') THEN RAISE(ABORT,'leave employee must be active workspace member') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM v2_staff_leave_requests r WHERE r.workspace_id=NEW.workspace_id AND r.employee_user_id=NEW.employee_user_id AND r.status IN ('pending','approved') AND NEW.start_date<=r.end_date AND NEW.end_date>=r.start_date) THEN RAISE(ABORT,'leave request overlaps existing request') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_staff_leave_overlap_update BEFORE UPDATE OF start_date,end_date,status ON v2_staff_leave_requests WHEN NEW.status IN ('pending','approved') BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM v2_staff_leave_requests r WHERE r.id<>NEW.id AND r.workspace_id=NEW.workspace_id AND r.employee_user_id=NEW.employee_user_id AND r.status IN ('pending','approved') AND NEW.start_date<=r.end_date AND NEW.end_date>=r.start_date) THEN RAISE(ABORT,'leave request overlaps existing request') END;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped employee leave requests for annual/sick/unpaid/personal/other, inclusive day calculation, pending/approved/rejected/cancelled lifecycle, overlapping request prevention, manager review and employee self-cancel pending; UI, migration and automated tests. No payroll or attendance auto-posting.',updated_at=CURRENT_TIMESTAMP WHERE module_key='staff_leave_manager';
