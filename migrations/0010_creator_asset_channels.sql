PRAGMA foreign_keys = ON;
-- Add optional channel ownership to Creator Studio media metadata.
-- Existing workspace-level assets remain visible for backward compatibility.
ALTER TABLE v2_creator_assets ADD COLUMN channel_id TEXT REFERENCES v2_channels(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_v2_creator_assets_channel ON v2_creator_assets(workspace_id,channel_id,created_at);
