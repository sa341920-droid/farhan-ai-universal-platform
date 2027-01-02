PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_code_reviews (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 file_name TEXT NOT NULL,
 language TEXT NOT NULL CHECK(language IN ('javascript','typescript','python','html','css','sql','other')),
 score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100),
 grade TEXT NOT NULL,
 finding_count INTEGER NOT NULL CHECK(finding_count>=0),
 results_json TEXT NOT NULL,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_code_reviews_workspace_created ON v2_code_reviews(workspace_id,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='LOCAL_PATTERN_STATIC_REVIEW',test_evidence='Workspace-scoped static pattern review detects selected risky patterns (dynamic eval/Function, raw HTML injection, possible hard-coded secrets, shell execution, SQL interpolation, wildcard CORS and TODO/FIXME), reports line/evidence/recommendations and saves findings only, not source code. Not a compiler or full security scanner. UI public/code-review-assistant.html; API functions/api/v2/code-review-assistant.js; tests scripts/test-code-review-assistant.mjs; migration 0172.',updated_at=CURRENT_TIMESTAMP WHERE module_key='code_review_assistant';
