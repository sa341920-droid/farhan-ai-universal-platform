PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_competitor_research (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 competitor_name TEXT NOT NULL,
 website_url TEXT NOT NULL DEFAULT '',
 platform TEXT NOT NULL CHECK(platform IN ('website','facebook','instagram','tiktok','youtube','linkedin','pinterest','x','other')),
 category TEXT NOT NULL DEFAULT '',
 followers_estimate INTEGER CHECK(followers_estimate IS NULL OR followers_estimate>=0),
 content_frequency TEXT NOT NULL DEFAULT '',
 engagement_notes TEXT NOT NULL DEFAULT '',
 strengths TEXT NOT NULL DEFAULT '',
 weaknesses TEXT NOT NULL DEFAULT '',
 source_url TEXT NOT NULL,
 research_date TEXT NOT NULL,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_competitor_research_workspace_date
 ON v2_competitor_research(workspace_id,research_date DESC);
UPDATE v2_module_registry
 SET status='IMPLEMENTED',
     frontend_status='IMPLEMENTED',
     backend_status='IMPLEMENTED',
     database_status='IMPLEMENTED',
     permission_status='IMPLEMENTED',
     integration_status='MANUAL_RESEARCH_RECORDS',
     test_evidence='Workspace-scoped competitor research register stores competitor profiles, platform/category, manually observed follower estimate, content frequency, engagement notes, strengths/weaknesses, research date and mandatory source URL. URL schemes restricted to HTTP(S); no automated scraping or inferred live metrics. UI public/competitor-research.html; API functions/api/v2/competitor-research.js; tests scripts/test-competitor-research.mjs; migration 0144.',
     updated_at=CURRENT_TIMESTAMP
 WHERE module_key='competitor_research';
