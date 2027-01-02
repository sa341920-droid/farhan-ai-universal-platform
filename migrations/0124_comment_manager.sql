PRAGMA foreign_keys = ON;
-- Workspace-scoped social comment records and reply drafts. No external fetching or sending is performed.
CREATE TABLE IF NOT EXISTS v2_social_comments (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 platform TEXT NOT NULL CHECK(platform IN ('facebook','instagram','tiktok','youtube','linkedin','pinterest','x','whatsapp','general')),
 external_comment_id TEXT NOT NULL DEFAULT '',
 author_name TEXT NOT NULL,
 author_handle TEXT NOT NULL DEFAULT '',
 comment_text TEXT NOT NULL,
 post_url TEXT NOT NULL DEFAULT '',
 received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','replied','hidden','flagged')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,platform,external_comment_id)
);
CREATE TABLE IF NOT EXISTS v2_social_comment_replies (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 comment_id TEXT NOT NULL REFERENCES v2_social_comments(id) ON DELETE CASCADE,
 reply_text TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_social_comments_workspace_status
 ON v2_social_comments(workspace_id,status,received_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_social_comment_replies_comment
 ON v2_social_comment_replies(workspace_id,comment_id,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_social_comment_reply_workspace
BEFORE INSERT ON v2_social_comment_replies
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_social_comments c WHERE c.id=NEW.comment_id AND c.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'comment reply must belong to workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped social comment records, platform and external ID uniqueness, moderation status, reply drafts and approval state, workspace guard and scripts/test-comment-manager.mjs; migration 0124. External comment sync and reply publishing are not performed.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='comment_manager';
