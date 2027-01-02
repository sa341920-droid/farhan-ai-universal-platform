PRAGMA foreign_keys = ON;
-- Workspace-scoped quiz builder and answer keys. Attempts, grading and student access remain separate.
CREATE TABLE IF NOT EXISTS v2_course_quizzes (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 course_id TEXT NOT NULL REFERENCES v2_courses(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
 pass_percent INTEGER NOT NULL DEFAULT 60 CHECK(pass_percent BETWEEN 0 AND 100),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_quiz_questions (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 quiz_id TEXT NOT NULL REFERENCES v2_course_quizzes(id) ON DELETE CASCADE,
 question_number INTEGER NOT NULL CHECK(question_number>=1),
 question_type TEXT NOT NULL CHECK(question_type IN ('multiple_choice','true_false','short_answer')),
 prompt TEXT NOT NULL,
 options_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(options_json)),
 correct_answer TEXT NOT NULL,
 points REAL NOT NULL DEFAULT 1 CHECK(points>0),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,quiz_id,question_number)
);
CREATE INDEX IF NOT EXISTS idx_v2_course_quizzes_workspace_status
 ON v2_course_quizzes(workspace_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_quiz_questions_quiz
 ON v2_quiz_questions(workspace_id,quiz_id,question_number);
CREATE TRIGGER IF NOT EXISTS trg_v2_course_quiz_workspace
BEFORE INSERT ON v2_course_quizzes
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_courses c
  WHERE c.id=NEW.course_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'quiz course must belong to workspace') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_quiz_question_workspace
BEFORE INSERT ON v2_quiz_questions
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_course_quizzes q
  WHERE q.id=NEW.quiz_id AND q.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'quiz question must belong to workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped quiz creation and question bank with MCQ/true-false/short-answer types, JSON options validation, answer keys, points, unique ordering and course isolation; scripts/test-quizzes.mjs; migration 0115. Student attempts and grading remain separate.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='quiz_and_assessment_builder';
