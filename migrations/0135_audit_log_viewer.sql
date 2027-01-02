CREATE INDEX IF NOT EXISTS idx_v2_audit_log_user_created
 ON v2_audit_log(user_id,created_at DESC);
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Read-only workspace-scoped audit log viewer with actor, action, entity and timestamp filters; owner/manager-only access; scripts/test-audit-log-viewer.mjs; migration 0135 index.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='audit_log_viewer';
