PRAGMA foreign_keys = ON;
-- Workspace-scoped course and lesson builder. Enrollment, payments and streaming remain separate integrations.
CREATE TABLE IF NOT EXISTS v2_courses (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
 price REAL NOT NULL DEFAULT 0 CHECK(price>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_course_lessons (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 course_id TEXT NOT NULL REFERENCES v2_courses(id) ON DELETE CASCADE,
 lesson_number INTEGER NOT NULL CHECK(lesson_number>=1),
 title TEXT NOT NULL,
 content_text TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published')),
 is_preview INTEGER NOT NULL DEFAULT 0 CHECK(is_preview IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,course_id,lesson_number)
);
CREATE INDEX IF NOT EXISTS idx_v2_courses_workspace_status
 ON v2_courses(workspace_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_course_lessons_course
 ON v2_course_lessons(workspace_id,course_id,lesson_number);
CREATE TRIGGER IF NOT EXISTS trg_v2_course_lesson_workspace
BEFORE INSERT ON v2_course_lessons
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_courses c
  WHERE c.id=NEW.course_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'course lesson must belong to workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped course and lesson creation/list/update, draft/published/archived states, unique lesson ordering, tenant isolation and scripts/test-courses.mjs; migration 0111. Enrollment, payment and video hosting are separate.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='course_builder';
