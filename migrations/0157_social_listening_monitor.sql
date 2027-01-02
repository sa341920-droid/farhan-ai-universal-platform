PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_social_mentions (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 platform TEXT NOT NULL CHECK(platform IN ('youtube','instagram','tiktok','facebook','linkedin','x','pinterest','other')),
 mention_type TEXT NOT NULL CHECK(mention_type IN ('mention','comment','review','tag','message')),
 author_handle TEXT NOT NULL DEFAULT '',
 mention_text TEXT NOT NULL,
 content_url TEXT NOT NULL DEFAULT '',
 sentiment TEXT NOT NULL DEFAULT 'neutral' CHECK(sentiment IN ('positive','neutral','negative','mixed')),
 priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),
 observed_date TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewed','replied','escalated','closed')),
 assigned_to TEXT REFERENCES v2_users(id),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_social_mentions_workspace_status ON v2_social_mentions(workspace_id,status,observed_date DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='MANUAL_MENTION_TRACKING',test_evidence='Workspace-scoped social listening register captures sourced mentions/comments/reviews/tags/messages, sentiment, priority, date, assigned owner, notes and response status. Manual records only; no live listening API or scraping claimed. UI public/social-listening.html; API functions/api/v2/social-listening.js; tests scripts/test-social-listening.mjs; migration 0157.',updated_at=CURRENT_TIMESTAMP WHERE module_key='social_listening_and_mention_monitor';
