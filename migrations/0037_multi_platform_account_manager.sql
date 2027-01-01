PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_platform_accounts (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 platform TEXT NOT NULL CHECK(platform IN ('facebook','instagram','tiktok','youtube','whatsapp','snapchat','linkedin','pinterest','x','telegram','google_business','other')),
 account_type TEXT NOT NULL DEFAULT 'profile' CHECK(account_type IN ('profile','page','channel','business')),
 account_name TEXT NOT NULL, handle TEXT NOT NULL, external_account_id TEXT NOT NULL DEFAULT '',
 profile_url TEXT NOT NULL DEFAULT '', owner_name TEXT NOT NULL DEFAULT '', timezone TEXT NOT NULL DEFAULT 'Asia/Karachi',
 required_scopes TEXT NOT NULL DEFAULT '', credential_secret_ref TEXT NOT NULL DEFAULT '',
 connection_status TEXT NOT NULL DEFAULT 'not_configured' CHECK(connection_status IN ('not_configured','credentials_configured','reconnect_required','disabled')),
 notes TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,platform,handle)
);
CREATE INDEX IF NOT EXISTS idx_v2_platform_accounts_workspace ON v2_platform_accounts(workspace_id,platform,connection_status);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped multi-platform account inventory for Facebook, Instagram, TikTok, YouTube, WhatsApp, Snapchat, LinkedIn, Pinterest, X, Telegram and Google Business; handles, scopes, secret references, connection readiness states, role permissions, audit, UI and tests; migration 0037. Does not store access tokens or claim live OAuth connections.',updated_at=CURRENT_TIMESTAMP WHERE module_key='multi_platform_account_manager';
