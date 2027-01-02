PRAGMA foreign_keys = ON;
-- Workspace-scoped source content and platform variants; AI rewriting and external publishing are separate integrations.
CREATE TABLE IF NOT EXISTS v2_content_sources (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 source_type TEXT NOT NULL CHECK(source_type IN ('article','video','podcast','social_post','email','other')),
 source_text TEXT NOT NULL,
 source_url TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_content_variants (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 source_id TEXT NOT NULL REFERENCES v2_content_sources(id) ON DELETE CASCADE,
 platform TEXT NOT NULL CHECK(platform IN ('facebook','instagram','tiktok','youtube','linkedin','pinterest','x','whatsapp','blog','email')),
 title TEXT NOT NULL,
 content_text TEXT NOT NULL,
 hashtags_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(hashtags_json)),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_content_sources_workspace
 ON v2_content_sources(workspace_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_content_variants_source
 ON v2_content_variants(workspace_id,source_id,status,updated_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_content_variant_workspace
BEFORE INSERT ON v2_content_variants
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_content_sources s WHERE s.id=NEW.source_id AND s.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'content variant source must belong to workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped source library and platform-specific content variants with hashtags and draft/approved/archived states, workspace source guard and scripts/test-content-repurposing.mjs; migration 0128. AI rewriting and external publishing are separate.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='content_repurposing_tool';
