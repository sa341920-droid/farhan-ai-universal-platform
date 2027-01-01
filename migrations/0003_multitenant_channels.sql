PRAGMA foreign_keys = ON;
-- Additive multi-tenant creator foundation. Does not modify legacy or v2 business tables.
CREATE TABLE IF NOT EXISTS v2_workspaces (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
 owner_user_id TEXT NOT NULL REFERENCES v2_users(id), status TEXT NOT NULL DEFAULT 'active'
 CHECK(status IN ('active','suspended','archived')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_workspace_members (
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES v2_users(id) ON DELETE CASCADE,
 role TEXT NOT NULL DEFAULT 'viewer' CHECK(role IN ('owner','admin','manager','editor','viewer')),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('invited','active','suspended')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(workspace_id,user_id)
);
CREATE TABLE IF NOT EXISTS v2_brands (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 name TEXT NOT NULL, description TEXT DEFAULT '', logo_url TEXT, cover_url TEXT,
 default_language TEXT NOT NULL DEFAULT 'en', country_code TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_niches (
 id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, category_group TEXT NOT NULL DEFAULT 'general',
 is_system INTEGER NOT NULL DEFAULT 0 CHECK(is_system IN (0,1)),
 created_by TEXT REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_channels (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 brand_id TEXT REFERENCES v2_brands(id) ON DELETE SET NULL,
 name TEXT NOT NULL, platform TEXT NOT NULL, account_type TEXT NOT NULL DEFAULT 'creator'
 CHECK(account_type IN ('personal','creator','business','client')),
 username TEXT, external_account_id TEXT, niche_id TEXT REFERENCES v2_niches(id),
 language TEXT NOT NULL DEFAULT 'en', country_code TEXT, target_market TEXT,
 audience_notes TEXT, content_strategy TEXT, posting_timezone TEXT DEFAULT 'Asia/Karachi',
 monetization_status TEXT NOT NULL DEFAULT 'unknown',
 connection_status TEXT NOT NULL DEFAULT 'not_connected'
 CHECK(connection_status IN ('not_connected','pending','connected','expired','error','disconnected')),
 approval_required INTEGER NOT NULL DEFAULT 1 CHECK(approval_required IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_channels_external_unique
 ON v2_channels(workspace_id,platform,external_account_id) WHERE external_account_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_v2_channels_workspace ON v2_channels(workspace_id,created_at);
CREATE INDEX IF NOT EXISTS idx_v2_workspace_members_user ON v2_workspace_members(user_id,status);
CREATE TABLE IF NOT EXISTS v2_channel_schedules (
 id TEXT PRIMARY KEY, channel_id TEXT NOT NULL REFERENCES v2_channels(id) ON DELETE CASCADE,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 timezone TEXT NOT NULL DEFAULT 'Asia/Karachi', schedule_json TEXT NOT NULL DEFAULT '{}',
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_module_registry (
 module_key TEXT PRIMARY KEY, module_name TEXT NOT NULL, module_group TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'PLANNED' CHECK(status IN ('PLANNED','IN PROGRESS','IMPLEMENTED','TESTED','BLOCKED','FAILED')),
 frontend_status TEXT NOT NULL DEFAULT 'PLANNED', backend_status TEXT NOT NULL DEFAULT 'PLANNED',
 database_status TEXT NOT NULL DEFAULT 'PLANNED', integration_status TEXT NOT NULL DEFAULT 'BLOCKED',
 permission_status TEXT NOT NULL DEFAULT 'PLANNED', test_evidence TEXT,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
