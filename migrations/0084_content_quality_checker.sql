PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_content_quality_checks (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 platform TEXT NOT NULL,
 title TEXT NOT NULL DEFAULT '',
 title_length INTEGER NOT NULL,
 content_length INTEGER NOT NULL,
 score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100),
 grade TEXT NOT NULL CHECK(grade IN ('excellent','good','needs_work')),
 findings_json TEXT NOT NULL,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_content_quality_workspace_date ON v2_content_quality_checks(workspace_id,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped deterministic content quality analysis for platform-specific title/body length, CTA, hashtags, keyword presence, readability and repetition; stores score/metadata/findings but not full content; UI, API and automated tests; migration 0084. No AI inference or fact/copyright verification claimed.',updated_at=CURRENT_TIMESTAMP WHERE module_key='content_quality_checker';
