PRAGMA foreign_keys = ON;
-- Workspace-scoped event planning and registration; no payment gateway or external webinar is implied.
CREATE TABLE IF NOT EXISTS v2_events (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 start_at TEXT NOT NULL,
 end_at TEXT NOT NULL,
 location TEXT NOT NULL DEFAULT '',
 capacity INTEGER CHECK(capacity IS NULL OR capacity>=1),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','cancelled')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(end_at>start_at)
);
CREATE TABLE IF NOT EXISTS v2_event_registrations (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 event_id TEXT NOT NULL REFERENCES v2_events(id) ON DELETE CASCADE,
 attendee_name TEXT NOT NULL,
 email TEXT NOT NULL,
 phone TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'registered' CHECK(status IN ('registered','cancelled','attended')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,event_id,email)
);
CREATE INDEX IF NOT EXISTS idx_v2_events_workspace_start
 ON v2_events(workspace_id,status,start_at);
CREATE INDEX IF NOT EXISTS idx_v2_event_registrations_event
 ON v2_event_registrations(workspace_id,event_id,status,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_event_registration_guard
BEFORE INSERT ON v2_event_registrations
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_events e
  WHERE e.id=NEW.event_id AND e.workspace_id=NEW.workspace_id AND e.status='published'
 ) THEN RAISE(ABORT,'event must be published in workspace before registration') END;
 SELECT CASE WHEN (
  SELECT capacity FROM v2_events e WHERE e.id=NEW.event_id AND e.workspace_id=NEW.workspace_id
 ) IS NOT NULL AND (
  SELECT COUNT(*) FROM v2_event_registrations r
  WHERE r.event_id=NEW.event_id AND r.workspace_id=NEW.workspace_id AND r.status='registered'
 ) >= (
  SELECT capacity FROM v2_events e WHERE e.id=NEW.event_id AND e.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'event capacity reached') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_event_registration_update_guard
BEFORE UPDATE OF status ON v2_event_registrations
WHEN NEW.status='registered' AND OLD.status<>'registered'
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_events e
  WHERE e.id=NEW.event_id AND e.workspace_id=NEW.workspace_id AND e.status='published'
 ) THEN RAISE(ABORT,'event must be published in workspace before registration') END;
 SELECT CASE WHEN (
  SELECT capacity FROM v2_events e WHERE e.id=NEW.event_id AND e.workspace_id=NEW.workspace_id
 ) IS NOT NULL AND (
  SELECT COUNT(*) FROM v2_event_registrations r
  WHERE r.event_id=NEW.event_id AND r.workspace_id=NEW.workspace_id AND r.status='registered' AND r.id<>OLD.id
 ) >= (
  SELECT capacity FROM v2_events e WHERE e.id=NEW.event_id AND e.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'event capacity reached') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped event create/list/status management and attendee registration, unique email, published-only registration, capacity enforcement, date constraints and scripts/test-events.mjs; migration 0114. Payments and external webinar hosting are separate.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='event_manager';
