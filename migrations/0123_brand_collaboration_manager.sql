PRAGMA foreign_keys = ON;
-- Workspace-scoped brand partner CRM and collaboration agreements; compensation is tracked, not paid.
CREATE TABLE IF NOT EXISTS v2_brand_partners (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 brand_name TEXT NOT NULL,
 contact_name TEXT NOT NULL DEFAULT '',
 email TEXT NOT NULL DEFAULT '',
 phone TEXT NOT NULL DEFAULT '',
 website TEXT NOT NULL DEFAULT '',
 industry TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'prospect' CHECK(status IN ('prospect','active','inactive')),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_brand_collaborations (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 partner_id TEXT NOT NULL REFERENCES v2_brand_partners(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 platform TEXT NOT NULL DEFAULT 'general',
 deliverables TEXT NOT NULL DEFAULT '',
 compensation REAL NOT NULL DEFAULT 0 CHECK(compensation>=0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 start_date TEXT,
 due_date TEXT,
 status TEXT NOT NULL DEFAULT 'proposed' CHECK(status IN ('proposed','negotiating','confirmed','in_progress','completed','cancelled')),
 assigned_to TEXT REFERENCES v2_users(id),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_brand_partners_workspace_status
 ON v2_brand_partners(workspace_id,status,brand_name);
CREATE INDEX IF NOT EXISTS idx_v2_brand_collaborations_workspace_status
 ON v2_brand_collaborations(workspace_id,status,due_date);
CREATE TRIGGER IF NOT EXISTS trg_v2_brand_collaboration_workspace
BEFORE INSERT ON v2_brand_collaborations
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_brand_partners p WHERE p.id=NEW.partner_id AND p.workspace_id=NEW.workspace_id
 ) THEN RAISE(ABORT,'brand collaboration partner must belong to workspace') END;
 SELECT CASE WHEN NEW.assigned_to IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.assigned_to AND m.workspace_id=NEW.workspace_id AND m.status='active'
 ) THEN RAISE(ABORT,'brand collaboration assignee must be active workspace member') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped brand partner CRM and collaboration tracking with deliverables, compensation records, due dates, lifecycle states, active workspace assignee guard and scripts/test-brand-collaborations.mjs; migration 0123. Payments and external sponsor messaging are not performed.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='brand_collaboration_manager';
