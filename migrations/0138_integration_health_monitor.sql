PRAGMA foreign_keys = ON;
-- Integration Health Monitor reports credential readiness only. It never treats a saved key as a live connection.
UPDATE v2_module_registry
 SET status='IMPLEMENTED',
     frontend_status='IMPLEMENTED',
     backend_status='IMPLEMENTED',
     database_status='NOT_REQUIRED',
     permission_status='IMPLEMENTED',
     integration_status='CREDENTIAL_READINESS_ONLY',
     test_evidence='Authenticated read-only integration readiness dashboard uses functions/api/v2/integrations.js to report configured versus missing provider credentials across AI, communications and social groups. Secret values are never returned. Credential presence is not live authorization; provider health probes and live connection status remain explicitly unverified. UI public/integration-health.html; tests scripts/test-integration-health.mjs.',
     updated_at=CURRENT_TIMESTAMP
 WHERE module_key='integration_health_monitor';
