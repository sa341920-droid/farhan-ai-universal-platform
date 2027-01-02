PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_keyword_research (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 keyword TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('youtube','google','website','facebook','instagram','tiktok','linkedin','pinterest','x','other')),
 language TEXT NOT NULL DEFAULT 'en',
 country_code TEXT NOT NULL DEFAULT '',
 search_intent TEXT NOT NULL DEFAULT 'unknown' CHECK(search_intent IN ('informational','navigational','commercial','transactional','local','unknown')),
 search_volume INTEGER CHECK(search_volume IS NULL OR search_volume>=0),
 difficulty REAL CHECK(difficulty IS NULL OR (difficulty>=0 AND difficulty<=100)),
 priority INTEGER NOT NULL DEFAULT 3 CHECK(priority BETWEEN 1 AND 5),
 source_url TEXT NOT NULL,
 research_date TEXT NOT NULL,
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_keyword_research_workspace_priority
 ON v2_keyword_research(workspace_id,priority DESC,research_date DESC);
UPDATE v2_module_registry
 SET status='IMPLEMENTED',
     frontend_status='IMPLEMENTED',
     backend_status='IMPLEMENTED',
     database_status='IMPLEMENTED',
     permission_status='IMPLEMENTED',
     integration_status='MANUAL_SOURCE_RESEARCH',
     test_evidence='Workspace-scoped keyword research register stores target platform/language/country, search intent, optional volume/difficulty, priority, research date, notes and mandatory HTTP(S) evidence URL. No live keyword-volume API or ranking estimates are claimed. UI public/keyword-research.html; API functions/api/v2/keyword-research.js; tests scripts/test-keyword-research.mjs; migration 0145.',
     updated_at=CURRENT_TIMESTAMP
 WHERE module_key='keyword_research';
