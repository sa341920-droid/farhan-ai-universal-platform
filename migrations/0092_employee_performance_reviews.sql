PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_staff_performance_reviews (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 employee_user_id TEXT NOT NULL REFERENCES v2_users(id) ON DELETE CASCADE,
 review_period TEXT NOT NULL CHECK(length(review_period)=7 AND review_period GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
 rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
 strengths TEXT NOT NULL DEFAULT '',
 improvement_areas TEXT NOT NULL DEFAULT '',
 goals TEXT NOT NULL DEFAULT '',
 manager_comments TEXT NOT NULL DEFAULT '',
 employee_comment TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','final')),
 reviewed_by TEXT NOT NULL REFERENCES v2_users(id),
 acknowledged_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,employee_user_id,review_period)
);
CREATE INDEX IF NOT EXISTS idx_v2_staff_reviews_workspace_period ON v2_staff_performance_reviews(workspace_id,review_period DESC,status);
CREATE TRIGGER IF NOT EXISTS trg_v2_staff_review_member_insert BEFORE INSERT ON v2_staff_performance_reviews BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.employee_user_id AND m.workspace_id=NEW.workspace_id AND m.status='active') THEN RAISE(ABORT,'review employee must be active workspace member') END; END;
CREATE TRIGGER IF NOT EXISTS trg_v2_staff_review_member_update BEFORE UPDATE OF employee_user_id,workspace_id ON v2_staff_performance_reviews BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.employee_user_id AND m.workspace_id=NEW.workspace_id AND m.status='active') THEN RAISE(ABORT,'review employee must be active workspace member') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped monthly staff performance reviews with 1-5 rating, strengths, improvement areas, goals, manager comments, draft/final lifecycle, employee acknowledgement and attendance summary; active-member triggers, manager/self permissions, UI and automated tests; migration 0092.',updated_at=CURRENT_TIMESTAMP WHERE module_key='employee_performance_manager';
