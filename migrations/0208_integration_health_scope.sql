-- Integration readiness is workspace-authenticated and visible in the diagnostics UI.
-- Credentials are deployment-wide environment bindings; this module reports presence only,
-- never treats credential presence as a successful live connection.
UPDATE v2_module_registry
SET status='IN PROGRESS',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IN PROGRESS',
 test_evidence='functions/api/v2/integrations.js; workspace membership authorization; read-only credential presence reporting with no secret exposure; diagnostics UI; scripts/test-integration-health.mjs.',
 updated_at=CURRENT_TIMESTAMP
WHERE module_key='integration_health_monitor';
