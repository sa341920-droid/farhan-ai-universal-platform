PRAGMA foreign_keys = ON;
-- Ticket conversation threads; ticket CRUD remains in the existing support-tickets API.
CREATE TABLE IF NOT EXISTS v2_support_ticket_comments (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 ticket_id TEXT NOT NULL REFERENCES v2_support_tickets(id) ON DELETE CASCADE,
 author_id TEXT NOT NULL REFERENCES v2_users(id),
 body TEXT NOT NULL,
 visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','internal')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_support_ticket_comments_thread
 ON v2_support_ticket_comments(workspace_id,ticket_id,created_at);
CREATE TRIGGER IF NOT EXISTS trg_v2_support_ticket_comment_workspace
BEFORE INSERT ON v2_support_ticket_comments
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_support_tickets t
  WHERE t.id=NEW.ticket_id AND t.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'ticket comment must belong to workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped support ticket conversation threads, public/internal notes, manager-only internal visibility, ticket workspace isolation, audit events and scripts/test-helpdesk.mjs; migration 0113. External email/chat integrations remain separate.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='helpdesk_ticket_manager';
