PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_hashtag_research (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 hashtag TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('instagram','tiktok','youtube','facebook','linkedin','pinterest','x','other')),
 niche TEXT NOT NULL DEFAULT '',
 language TEXT NOT NULL DEFAULT 'en',
 country_code TEXT NOT NULL DEFAULT '',
 observed_posts INTEGER CHECK(observed_posts IS NULL OR observed_posts>=0),
 competition_level TEXT NOT NULL DEFAULT 'unknown' CHECK(competition_level IN ('low','medium','high','unknown')),
 relevance_score INTEGER NOT NULL DEFAULT 3 CHECK(relevance_score BETWEEN 1 AND 5),
 priority INTEGER NOT NULL DEFAULT 3 CHECK(priority BETWEEN 1 AND 5),
 source_url TEXT NOT NULL,
 research_date TEXT NOT NULL,
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_hashtag_research_workspace_priority
 ON v2_hashtag_research(workspace_id,priority DESC,research_date DESC);
UPDATE v2_module_registry
 SET status='IMPLEMENTED',
     frontend_status='IMPLEMENTED',
     backend_status='IMPLEMENTED',
     database_status='IMPLEMENTED',
     permission_status='IMPLEMENTED',
     integration_status='MANUAL_SOURCE_RESEARCH',
     test_evidence='Workspace-scoped hashtag research register stores platform, niche, language/country, observed post count, competition level, relevance score, priority, source URL and research date. Values are manual observations; live hashtag trend API and automatic monitoring are not claimed. UI public/hashtag-research.html; API functions/api/v2/hashtag-research.js; tests scripts/test-hashtag-research.mjs; migration 0146.',
     updated_at=CURRENT_TIMESTAMP
 WHERE module_key='hashtag_research';
