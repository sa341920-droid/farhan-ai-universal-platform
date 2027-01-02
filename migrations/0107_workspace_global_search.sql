PRAGMA foreign_keys = ON;
-- Global Search is a workspace-scoped read feature over existing records; no business data is rewritten.
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Workspace-scoped global search across customers, products and orders; authenticated read API, bounded results, search input validation and scripts/test-global-search.mjs; migration 0107.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='global_search';
