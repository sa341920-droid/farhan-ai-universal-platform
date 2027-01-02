PRAGMA foreign_keys = ON;
-- Workspace-scoped internal message inbox for active workspace members.
CREATE TABLE IF NOT EXISTS v2_inbox_threads (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 subject TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','archived')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_inbox_recipients (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 thread_id TEXT NOT NULL REFERENCES v2_inbox_threads(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES v2_users(id),
 last_read_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,thread_id,user_id)
);
CREATE TABLE IF NOT EXISTS v2_inbox_messages (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 thread_id TEXT NOT NULL REFERENCES v2_inbox_threads(id) ON DELETE CASCADE,
 sender_user_id TEXT NOT NULL REFERENCES v2_users(id),
 body_text TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_inbox_threads_workspace
 ON v2_inbox_threads(workspace_id,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_inbox_recipients_user
 ON v2_inbox_recipients(workspace_id,user_id,thread_id);
CREATE INDEX IF NOT EXISTS idx_v2_inbox_messages_thread
 ON v2_inbox_messages(workspace_id,thread_id,created_at);
CREATE TRIGGER IF NOT EXISTS trg_v2_inbox_recipient_guard
BEFORE INSERT ON v2_inbox_recipients
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_inbox_threads t JOIN v2_workspace_members m ON m.workspace_id=t.workspace_id
  WHERE t.id=NEW.thread_id AND t.workspace_id=NEW.workspace_id
   AND m.user_id=NEW.user_id AND m.status='active'
 ) THEN RAISE(ABORT,'inbox recipient must be active workspace member') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_inbox_message_guard
BEFORE INSERT ON v2_inbox_messages
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_inbox_threads t JOIN v2_inbox_recipients r ON r.thread_id=t.id AND r.workspace_id=t.workspace_id
  WHERE t.id=NEW.thread_id AND t.workspace_id=NEW.workspace_id AND t.status='open'
   AND r.user_id=NEW.sender_user_id
 ) THEN RAISE(ABORT,'inbox sender must be thread recipient in workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Workspace-scoped internal inbox threads, recipient membership, message history and read markers with database guards and scripts/test-message-inbox.mjs; migration 0133. External email/WhatsApp delivery is separate.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='message_inbox';
