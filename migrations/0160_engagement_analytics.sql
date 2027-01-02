PRAGMA foreign_keys = ON;
-- Engagement analytics is calculated from the existing workspace-scoped manual social metric snapshots.
UPDATE v2_module_registry
 SET status='IMPLEMENTED',
     frontend_status='IMPLEMENTED',
     backend_status='IMPLEMENTED',
     database_status='IMPLEMENTED',
     permission_status='IMPLEMENTED',
     integration_status='MANUAL_SNAPSHOT_ANALYTICS',
     test_evidence='Workspace-scoped engagement analytics groups latest snapshots by account/channel and platform; calculates weighted engagement/reach and click/impression rates, totals, account ranking and change against previous snapshot. Manual data only; no provider sync. UI public/engagement-analytics.html; API functions/api/v2/engagement-analytics.js; tests scripts/test-engagement-analytics.mjs; migration 0160.',
     updated_at=CURRENT_TIMESTAMP
 WHERE module_key='engagement_analytics';
