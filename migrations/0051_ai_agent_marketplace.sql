PRAGMA foreign_keys = ON;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_specialist_agents_id_workspace_marketplace ON v2_specialist_agents(id,workspace_id);
CREATE TABLE IF NOT EXISTS v2_agent_marketplace_listings (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 agent_id TEXT NOT NULL, listing_name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
 category TEXT NOT NULL DEFAULT 'general', tags TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'published' CHECK(status IN ('published','archived')),
 published_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(workspace_id,agent_id), UNIQUE(id,workspace_id),
 FOREIGN KEY(agent_id,workspace_id) REFERENCES v2_specialist_agents(id,workspace_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS v2_agent_marketplace_installs (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 listing_id TEXT NOT NULL, installed_agent_id TEXT NOT NULL, installed_by TEXT NOT NULL REFERENCES v2_users(id),
 installed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(workspace_id,listing_id,installed_agent_id),
 FOREIGN KEY(listing_id,workspace_id) REFERENCES v2_agent_marketplace_listings(id,workspace_id) ON DELETE CASCADE,
 FOREIGN KEY(installed_agent_id,workspace_id) REFERENCES v2_specialist_agents(id,workspace_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_v2_agent_marketplace_listings ON v2_agent_marketplace_listings(workspace_id,status,category);
CREATE INDEX IF NOT EXISTS idx_v2_agent_marketplace_installs ON v2_agent_marketplace_installs(workspace_id,listing_id,installed_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-internal agent marketplace with publish/archive listings, install-by-copy into paused specialist agent profile, isolated workspace references, install history, manager/editor permissions, audit, UI and tests; migration 0051. No cross-tenant/public marketplace or agent execution.',updated_at=CURRENT_TIMESTAMP WHERE module_key='ai_agent_marketplace';
