PRAGMA foreign_keys = ON;
UPDATE v2_module_registry
SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Publishing error management is provided by public/publishing-queue.html and functions/api/v2/publishing-queue.js: failed status and error display, bounded attempts, retry/backoff, retry/cancel actions, workspace isolation and worker-claim ownership. Tests scripts/test-publishing-queue.mjs and scripts/test-publishing-error-manager.mjs. External social publishing remains disconnected and is not claimed.',
 updated_at=CURRENT_TIMESTAMP
WHERE module_key='publishing_error_manager';
