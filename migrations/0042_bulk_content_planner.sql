PRAGMA foreign_keys = ON;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_content_calendar_id_workspace_bulk ON v2_content_calendar_items(id,workspace_id);
CREATE TABLE IF NOT EXISTS v2_bulk_content_batches (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 batch_name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'created' CHECK(status IN ('created','cancelled')),
 item_count INTEGER NOT NULL CHECK(item_count BETWEEN 1 AND 30), notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(id,workspace_id)
);
CREATE TABLE IF NOT EXISTS v2_bulk_content_batch_items (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 batch_id TEXT NOT NULL, content_item_id TEXT NOT NULL, position INTEGER NOT NULL CHECK(position BETWEEN 1 AND 30),
 planned_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,batch_id,position), UNIQUE(workspace_id,content_item_id),
 FOREIGN KEY(batch_id,workspace_id) REFERENCES v2_bulk_content_batches(id,workspace_id) ON DELETE CASCADE,
 FOREIGN KEY(content_item_id,workspace_id) REFERENCES v2_content_calendar_items(id,workspace_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_v2_bulk_batches_status ON v2_bulk_content_batches(workspace_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_bulk_batch_items ON v2_bulk_content_batch_items(workspace_id,batch_id,position);
CREATE TRIGGER IF NOT EXISTS trg_v2_bulk_content_batch_item_workspace BEFORE INSERT ON v2_bulk_content_batch_items
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_content_calendar_items c WHERE c.id=NEW.content_item_id AND c.workspace_id=NEW.workspace_id) THEN RAISE(ABORT,'content item must belong to batch workspace') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped bulk content batches up to 30 items, multi-platform/channel validation, draft creation in Content Calendar, batch-item mapping, safe cancellation before approval, manager/editor permissions, audit, UI and tests; migration 0042. No AI generation or publishing.',updated_at=CURRENT_TIMESTAMP WHERE module_key='bulk_content_planner';
