PRAGMA foreign_keys = ON;
-- Creator Studio metadata and rights tracking; no external publishing or remote media upload.
CREATE TABLE IF NOT EXISTS v2_creator_assets (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 brand_id TEXT REFERENCES v2_brands(id) ON DELETE SET NULL,
 asset_name TEXT NOT NULL, asset_type TEXT NOT NULL CHECK(asset_type IN ('image','video','audio','document','thumbnail','other')),
 source_url TEXT, storage_key TEXT, mime_type TEXT, file_size INTEGER CHECK(file_size IS NULL OR file_size>=0),
 rights_status TEXT NOT NULL DEFAULT 'needs_review' CHECK(rights_status IN ('needs_review','owned','licensed','public_domain','permission_granted','restricted')),
 rights_notes TEXT, attribution TEXT, created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_creator_content (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 brand_id TEXT REFERENCES v2_brands(id) ON DELETE SET NULL,
 channel_id TEXT REFERENCES v2_channels(id) ON DELETE SET NULL,
 title TEXT NOT NULL, content_type TEXT NOT NULL DEFAULT 'post' CHECK(content_type IN ('post','short_video','long_video','story','reel','article','podcast','email','campaign')),
 status TEXT NOT NULL DEFAULT 'idea' CHECK(status IN ('idea','brief','draft','review','approved','scheduled','published','archived')),
 objective TEXT, audience TEXT, language TEXT NOT NULL DEFAULT 'en', script_text TEXT, caption TEXT,
 hashtags TEXT, call_to_action TEXT, scheduled_at TEXT, published_at TEXT, external_post_id TEXT,
 created_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_creator_content_assets (
 content_id TEXT NOT NULL REFERENCES v2_creator_content(id) ON DELETE CASCADE,
 asset_id TEXT NOT NULL REFERENCES v2_creator_assets(id) ON DELETE CASCADE,
 PRIMARY KEY(content_id,asset_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_creator_content_workspace ON v2_creator_content(workspace_id,status,created_at);
CREATE INDEX IF NOT EXISTS idx_v2_creator_assets_workspace ON v2_creator_assets(workspace_id,created_at);
