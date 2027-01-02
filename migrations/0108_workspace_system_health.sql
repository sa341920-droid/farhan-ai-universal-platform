PRAGMA foreign_keys = ON;
-- Workspace health dashboard is read-only and reports local database readiness without exposing secrets.
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Authenticated read-only workspace health endpoint checks D1 binding and core workspace table availability/counts; no secrets exposed; scripts/test-system-health.mjs; migration 0108.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='system_health_dashboard';
