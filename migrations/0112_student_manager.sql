PRAGMA foreign_keys = ON;
-- Workspace-scoped course student records and progress; no payment or login account is created.
CREATE TABLE IF NOT EXISTS v2_course_enrollments (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 course_id TEXT NOT NULL REFERENCES v2_courses(id) ON DELETE CASCADE,
 student_name TEXT NOT NULL,
 email TEXT NOT NULL,
 phone TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'enrolled' CHECK(status IN ('enrolled','paused','completed','cancelled')),
 progress_percent INTEGER NOT NULL DEFAULT 0 CHECK(progress_percent BETWEEN 0 AND 100),
 enrolled_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 completed_at TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,course_id,email)
);
CREATE INDEX IF NOT EXISTS idx_v2_course_enrollments_course
 ON v2_course_enrollments(workspace_id,course_id,status,enrolled_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_course_enrollment_workspace
BEFORE INSERT ON v2_course_enrollments
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_courses c
  WHERE c.id=NEW.course_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'course enrollment must belong to workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped course student enrollment, unique student email per course, progress percent, enrolled/paused/completed/cancelled status, course isolation and scripts/test-students.mjs; migration 0112. Student login and payment checkout are separate.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='student_manager';
