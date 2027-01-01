PRAGMA foreign_keys = ON;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_content_calendar_id_workspace ON v2_content_calendar_items(id,workspace_id);
CREATE TABLE IF NOT EXISTS v2_publishing_queue (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 content_item_id TEXT NOT NULL, priority INTEGER NOT NULL DEFAULT 5 CHECK(priority BETWEEN 1 AND 10),
 scheduled_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','succeeded','failed','cancelled')),
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts>=0), max_attempts INTEGER NOT NULL DEFAULT 3 CHECK(max_attempts BETWEEN 1 AND 10),
 next_attempt_at TEXT NOT NULL, locked_by TEXT REFERENCES v2_users(id), locked_at TEXT,
 external_post_id TEXT, last_error TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,content_item_id),
 FOREIGN KEY(content_item_id,workspace_id) REFERENCES v2_content_calendar_items(id,workspace_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_v2_publishing_queue_due ON v2_publishing_queue(workspace_id,status,next_attempt_at,priority DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_publishing_queue_approved_content BEFORE INSERT ON v2_publishing_queue
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_content_calendar_items c WHERE c.id=NEW.content_item_id AND c.workspace_id=NEW.workspace_id AND c.status IN ('approved','scheduled')) THEN RAISE(ABORT,'only approved or scheduled content can enter publishing queue') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped publishing queue for approved/scheduled content, priority, due-time, guarded worker claim, attempt limits, retry/backoff, success/failure/cancel records, workspace trigger, manager permissions, audit, UI and tests; migration 0041. Queue orchestration only; no provider API/background publisher.',updated_at=CURRENT_TIMESTAMP WHERE module_key='publishing_queue';
