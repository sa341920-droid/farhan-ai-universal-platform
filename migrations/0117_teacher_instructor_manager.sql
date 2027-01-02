PRAGMA foreign_keys = ON;
-- Workspace-scoped instructor profiles and course assignments.
CREATE TABLE IF NOT EXISTS v2_instructors (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 name TEXT NOT NULL,
 email TEXT NOT NULL,
 phone TEXT NOT NULL DEFAULT '',
 bio TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,email)
);
CREATE TABLE IF NOT EXISTS v2_course_instructors (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 course_id TEXT NOT NULL REFERENCES v2_courses(id) ON DELETE CASCADE,
 instructor_id TEXT NOT NULL REFERENCES v2_instructors(id) ON DELETE CASCADE,
 role TEXT NOT NULL DEFAULT 'instructor' CHECK(role IN ('instructor','assistant','reviewer')),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,course_id,instructor_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_instructors_workspace_status
 ON v2_instructors(workspace_id,status,name);
CREATE INDEX IF NOT EXISTS idx_v2_course_instructors_course
 ON v2_course_instructors(workspace_id,course_id,status);
CREATE TRIGGER IF NOT EXISTS trg_v2_course_instructor_workspace
BEFORE INSERT ON v2_course_instructors
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_courses c JOIN v2_instructors i ON i.workspace_id=c.workspace_id
  WHERE c.id=NEW.course_id AND i.id=NEW.instructor_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'course instructor assignment must belong to workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Workspace-scoped instructor profiles, unique instructor email, course assignments with instructor/assistant/reviewer roles, active/inactive states, cross-workspace assignment guard and scripts/test-instructors.mjs; migration 0117.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='teacher_instructor_manager';
