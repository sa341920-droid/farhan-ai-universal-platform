PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_knowledge_articles (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 180),
 slug TEXT NOT NULL,
 category TEXT NOT NULL DEFAULT 'General',
 content TEXT NOT NULL CHECK(length(content) BETWEEN 1 AND 20000),
 tags_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(tags_json)),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 updated_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,slug)
);
CREATE INDEX IF NOT EXISTS idx_v2_knowledge_workspace_status ON v2_knowledge_articles(workspace_id,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_knowledge_workspace_category ON v2_knowledge_articles(workspace_id,category);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-isolated knowledge article CRUD, title/content/category/tag search, draft/published/archived lifecycle, editor and manager permission checks, audit events, responsive UI and automated API tests; migration 0056. No external AI/provider calls.',updated_at=CURRENT_TIMESTAMP WHERE module_key='knowledge_base_manager';