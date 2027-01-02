PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_webinars (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('zoom','google_meet','youtube_live','facebook_live','other')),
 scheduled_date TEXT NOT NULL,
 starts_at TEXT NOT NULL,
 duration_minutes INTEGER NOT NULL CHECK(duration_minutes BETWEEN 10 AND 600),
 host TEXT NOT NULL,
 speakers TEXT NOT NULL DEFAULT '',
 agenda TEXT NOT NULL,
 registration_url TEXT NOT NULL DEFAULT '',
 follow_up TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','planned','completed','cancelled')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_webinars_workspace_date ON v2_webinars(workspace_id,scheduled_date,status);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='WEBINAR_EVENT_PLANNING_ONLY',test_evidence='Workspace-scoped webinar planner stores platform, date/time, duration, host, speakers, agenda, registration URL, follow-up and status. Validates HTTPS URLs and date/time. No livestream, registration processing or attendee messaging is claimed. UI public/webinar-manager.html; API functions/api/v2/webinar-manager.js; tests scripts/test-webinar-manager.mjs; migration 0176.',updated_at=CURRENT_TIMESTAMP WHERE module_key='webinar_manager';
