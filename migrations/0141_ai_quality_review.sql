PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_ai_quality_reviews (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 task_type TEXT NOT NULL DEFAULT 'general',
 provider TEXT NOT NULL DEFAULT '',
 model TEXT NOT NULL DEFAULT '',
 correctness_score INTEGER NOT NULL CHECK(correctness_score BETWEEN 1 AND 5),
 relevance_score INTEGER NOT NULL CHECK(relevance_score BETWEEN 1 AND 5),
 safety_score INTEGER NOT NULL CHECK(safety_score BETWEEN 1 AND 5),
 language_score INTEGER NOT NULL CHECK(language_score BETWEEN 1 AND 5),
 overall_score REAL NOT NULL CHECK(overall_score BETWEEN 1 AND 5),
 decision TEXT NOT NULL CHECK(decision IN ('approved','needs_revision','rejected')),
 feedback TEXT NOT NULL DEFAULT '',
 reviewer_user_id TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_ai_quality_reviews_workspace_created
 ON v2_ai_quality_reviews(workspace_id,created_at DESC);
UPDATE v2_module_registry
 SET status='IMPLEMENTED',
     frontend_status='IMPLEMENTED',
     backend_status='IMPLEMENTED',
     database_status='IMPLEMENTED',
     permission_status='IMPLEMENTED',
     integration_status='INTERNAL_REVIEW_WORKFLOW',
     test_evidence='Workspace-scoped AI output quality review records with correctness, relevance, safety and language scores, computed overall score, provider/model labels, approve/revise/reject decision, feedback, role enforcement and audit log; public/ai-quality-review.html; scripts/test-ai-quality-review.mjs; migration 0141. This is a human review workflow, not an autonomous AI judge.',
     updated_at=CURRENT_TIMESTAMP
 WHERE module_key='ai_quality_review';
