PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_video_title_reviews (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 video_topic TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('youtube','instagram','tiktok','facebook','linkedin','other')),
 primary_keyword TEXT NOT NULL DEFAULT '',
 audience TEXT NOT NULL,
 language TEXT NOT NULL DEFAULT 'English',
 results_json TEXT NOT NULL,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_video_title_reviews_workspace_created ON v2_video_title_reviews(workspace_id,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='LOCAL_HEURISTIC_SCORING',test_evidence='Workspace-scoped title review scores 1–20 candidate titles for length, keyword placement, readability, hook terms and risky absolute claims; saves ranked results and rationale. Heuristic scoring only; no live CTR prediction or platform trend data. UI public/video-title-optimizer.html; API functions/api/v2/video-title-optimizer.js; tests scripts/test-video-title-optimizer.mjs; migration 0159.',updated_at=CURRENT_TIMESTAMP WHERE module_key='video_title_optimizer';
