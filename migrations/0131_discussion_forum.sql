PRAGMA foreign_keys = ON;
-- Workspace-scoped discussion forum with categories, topics, replies and moderation.
CREATE TABLE IF NOT EXISTS v2_forum_categories (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 name TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 sort_order INTEGER NOT NULL DEFAULT 0,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,name)
);
CREATE TABLE IF NOT EXISTS v2_forum_topics (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 category_id TEXT NOT NULL REFERENCES v2_forum_categories(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 body_text TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','locked','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_forum_posts (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 topic_id TEXT NOT NULL REFERENCES v2_forum_topics(id) ON DELETE CASCADE,
 body_text TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'visible' CHECK(status IN ('visible','hidden')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_forum_categories_workspace
 ON v2_forum_categories(workspace_id,status,sort_order);
CREATE INDEX IF NOT EXISTS idx_v2_forum_topics_category
 ON v2_forum_topics(workspace_id,category_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_forum_posts_topic
 ON v2_forum_posts(workspace_id,topic_id,status,created_at);
CREATE TRIGGER IF NOT EXISTS trg_v2_forum_topic_workspace
BEFORE INSERT ON v2_forum_topics
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_forum_categories c WHERE c.id=NEW.category_id AND c.workspace_id=NEW.workspace_id AND c.status='active'
 ) THEN RAISE(ABORT,'forum category must be active in workspace') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_forum_post_workspace
BEFORE INSERT ON v2_forum_posts
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_forum_topics t WHERE t.id=NEW.topic_id AND t.workspace_id=NEW.workspace_id AND t.status='open'
 ) THEN RAISE(ABORT,'forum topic must be open in workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Workspace-scoped forum categories, topics, replies and moderation states with category/topic workspace guards and scripts/test-discussion-forum.mjs; migration 0131.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='discussion_forum';
