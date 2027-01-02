PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_media_rights_register (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 asset_title TEXT NOT NULL,
 asset_type TEXT NOT NULL CHECK(asset_type IN ('image','audio','video','font','template','document','other')),
 creator_name TEXT NOT NULL DEFAULT '',
 source_url TEXT NOT NULL DEFAULT '',
 license_type TEXT NOT NULL DEFAULT '',
 usage_scope TEXT NOT NULL DEFAULT '',
 attribution_required INTEGER NOT NULL DEFAULT 0 CHECK(attribution_required IN (0,1)),
 attribution_text TEXT NOT NULL DEFAULT '',
 territory TEXT NOT NULL DEFAULT '',
 expires_at TEXT,
 proof_url TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'needs_review' CHECK(status IN ('needs_review','owned','licensed','permission_granted','public_domain','restricted','expired')),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_media_rights_workspace_status ON v2_media_rights_register(workspace_id,status,expires_at);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='MANUAL_RIGHTS_REGISTER',test_evidence='Workspace-scoped copyright/media rights register records asset type, creator/source, license, usage scope, attribution requirement, territory, expiry, proof URL, rights status and notes; manager write controls and workspace isolation. Does not provide legal advice or verify license validity automatically. UI public/copyright-media-rights.html; API functions/api/v2/copyright-media-rights.js; tests scripts/test-copyright-media-rights.mjs; migration 0150.',updated_at=CURRENT_TIMESTAMP WHERE module_key='copyright_and_media_rights_register';
