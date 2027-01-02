PRAGMA foreign_keys = ON;
-- Workspace-scoped SEO metadata drafts. Publishing metadata to a live site is a separate integration.
CREATE TABLE IF NOT EXISTS v2_seo_pages (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 page_path TEXT NOT NULL,
 title TEXT NOT NULL,
 meta_description TEXT NOT NULL DEFAULT '',
 keywords_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(keywords_json)),
 canonical_url TEXT NOT NULL DEFAULT '',
 robots TEXT NOT NULL DEFAULT 'index,follow' CHECK(robots IN ('index,follow','noindex,follow','noindex,nofollow')),
 og_title TEXT NOT NULL DEFAULT '',
 og_description TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,page_path)
);
CREATE INDEX IF NOT EXISTS idx_v2_seo_pages_workspace_status
 ON v2_seo_pages(workspace_id,status,updated_at DESC);
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped SEO page metadata manager with unique paths, title/description/keywords, canonical URL, robots directives, Open Graph metadata and scripts/test-seo-manager.mjs; migration 0119. Live-site publishing and search engine indexing are not claimed.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='seo_manager';
