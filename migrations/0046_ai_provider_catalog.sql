PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_ai_provider_catalog (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 provider_code TEXT NOT NULL, display_name TEXT NOT NULL, website_url TEXT NOT NULL DEFAULT '',
 docs_url TEXT NOT NULL DEFAULT '', api_base_url TEXT NOT NULL DEFAULT '',
 auth_type TEXT NOT NULL DEFAULT 'api_key' CHECK(auth_type IN ('api_key','bearer','oauth','none','custom')),
 credential_secret_ref TEXT NOT NULL DEFAULT '',
 connection_status TEXT NOT NULL DEFAULT 'not_configured' CHECK(connection_status IN ('not_configured','secret_reference_set','disabled')),
 free_tier_notes TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(workspace_id,provider_code), UNIQUE(id,workspace_id)
);
CREATE TABLE IF NOT EXISTS v2_ai_provider_models (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 provider_id TEXT NOT NULL, model_code TEXT NOT NULL, display_name TEXT NOT NULL,
 capabilities_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(capabilities_json)),
 context_window INTEGER CHECK(context_window IS NULL OR context_window>0),
 input_cost_per_million REAL CHECK(input_cost_per_million IS NULL OR input_cost_per_million>=0),
 output_cost_per_million REAL CHECK(output_cost_per_million IS NULL OR output_cost_per_million>=0),
 pricing_currency TEXT NOT NULL DEFAULT 'USD' CHECK(length(pricing_currency)=3),
 free_tier INTEGER NOT NULL DEFAULT 0 CHECK(free_tier IN (0,1)),
 fallback_priority INTEGER NOT NULL DEFAULT 100 CHECK(fallback_priority BETWEEN 1 AND 1000),
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)), notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,provider_id,model_code),
 FOREIGN KEY(provider_id,workspace_id) REFERENCES v2_ai_provider_catalog(id,workspace_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_v2_ai_providers_status ON v2_ai_provider_catalog(workspace_id,connection_status,display_name);
CREATE INDEX IF NOT EXISTS idx_v2_ai_models_enabled ON v2_ai_provider_models(workspace_id,enabled,fallback_priority);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped AI provider and model catalog with auth type, docs/base URLs, secret-reference-only credential handling, model capabilities/context window/pricing/free-tier metadata/fallback priority, manager permissions, audit, UI and tests; migration 0046. Does not issue API keys or call providers.',updated_at=CURRENT_TIMESTAMP WHERE module_key='ai_provider_catalog';
