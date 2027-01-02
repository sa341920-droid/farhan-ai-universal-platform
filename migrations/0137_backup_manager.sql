PRAGMA foreign_keys = ON;
-- Existing authenticated workspace-scoped JSON export is now surfaced as a usable manager.
-- This does not claim automated snapshots, media backup, or restore support.
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Workspace-scoped authenticated JSON export for products, customers, orders, order items, inventory movements, ledger entries, social drafts and approvals; public/backup-manager.html; functions/api/v2/backup/export.js; scripts/test-backup-manager.mjs. Infrastructure snapshots, media and restore are out of scope.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='backup_manager';
