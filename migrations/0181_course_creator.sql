PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_courses (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 audience TEXT NOT NULL,
 level TEXT NOT NULL CHECK(level IN ('beginner','intermediate','advanced','all_levels')),
 language TEXT NOT NULL DEFAULT 'English',
 objectives TEXT NOT NULL,
 curriculum_json TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','review','approved','ready','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_courses_workspace_status ON v2_courses(workspace_id,status,updated_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='COURSE_CURRICULUM_BUILDER_ONLY',test_evidence='Workspace-scoped course creator captures description, audience, level, language, learning objectives and validated 1–50 lesson curriculum with duration/content. Manager-controlled status lifecycle. No learner enrollment, hosting, certificates or payment integration claimed. UI public/course-creator.html; API functions/api/v2/course-creator.js; tests scripts/test-course-creator.mjs; migration 0181.',updated_at=CURRENT_TIMESTAMP WHERE module_key='course_creator';
