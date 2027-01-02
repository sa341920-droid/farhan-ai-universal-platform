-- Restore Manager is deliberately validation-only at this stage.
UPDATE v2_module_registry
SET status='IN PROGRESS',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IN PROGRESS',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='functions/api/v2/backup/restore-preview.js; workspace owner/admin validation-only preview; format/version/table/size/row/workspace/duplicate-ID checks; scripts/test-restore-manager.mjs. No database restore writes are performed.',
 updated_at=CURRENT_TIMESTAMP
WHERE module_key='restore_manager';
