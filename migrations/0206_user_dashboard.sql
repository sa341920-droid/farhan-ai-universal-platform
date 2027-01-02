PRAGMA foreign_keys = ON;
UPDATE v2_module_registry
SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Workspace-scoped user dashboard API functions/api/v2/user-dashboard.js aggregates products, customers, orders, receivables and verified ledger totals; public/app.js overview consumes it; role permission checks are enforced; tests scripts/test-user-dashboard.mjs and scripts/test-user-dashboard-ui.mjs.',
 updated_at=CURRENT_TIMESTAMP
WHERE module_key='user_dashboard';
