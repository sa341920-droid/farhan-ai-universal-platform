PRAGMA foreign_keys = ON;
-- Personal activity history is scoped to the authenticated user because legacy audit rows do not carry workspace_id.
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Authenticated user-scoped activity history reads the existing audit log, supports action/entity filters and bounded pagination without exposing other users or workspaces; scripts/test-activity-history.mjs; migration 0120. Workspace-wide staff audit is separate.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='activity_history';
