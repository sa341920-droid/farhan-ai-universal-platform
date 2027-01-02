PRAGMA foreign_keys = ON;
-- Workspace-scoped ad creative briefs and copy drafts; no image generation or ad publishing is performed.
CREATE TABLE IF NOT EXISTS v2_ad_creatives (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 campaign_id TEXT REFERENCES v2_campaign_plans(id) ON DELETE SET NULL,
 title TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('facebook','instagram','tiktok','youtube','linkedin','pinterest','x','general')),
 headline TEXT NOT NULL DEFAULT '',
 primary_text TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 call_to_action TEXT NOT NULL DEFAULT '',
 target_audience TEXT NOT NULL DEFAULT '',
 creative_brief TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_ad_creatives_workspace_status
 ON v2_ad_creatives(workspace_id,status,updated_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_ad_creative_campaign_workspace
BEFORE INSERT ON v2_ad_creatives
WHEN NEW.campaign_id IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_campaign_plans c WHERE c.id=NEW.campaign_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'ad creative campaign must belong to workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped ad creative copy and brief drafts with platform, headline, primary text, CTA, audience, optional campaign association and approval lifecycle; scripts/test-ad-creative-studio.mjs; migration 0126. Image generation and ad publishing are not performed.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='ad_creative_studio';
