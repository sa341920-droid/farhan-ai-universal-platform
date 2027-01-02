PRAGMA foreign_keys = ON;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',
     frontend_status='IMPLEMENTED',
     backend_status='IMPLEMENTED',
     database_status='IMPLEMENTED',
     permission_status='IMPLEMENTED',
     integration_status='INTERNAL_WORKSPACE_CHANNEL_RECORDS',
     test_evidence='Workspace-scoped channel portfolio dashboard lists saved channel/account records with platform, username, connection state, monetization label, language/country and portfolio aggregates. Authenticated workspace access is enforced; no external OAuth, audience metrics or earnings are inferred. API functions/api/v2/channel-portfolio-dashboard.js; UI public/channel-portfolio-dashboard.html; tests scripts/test-channel-portfolio-dashboard.mjs; migration 0148.',
     updated_at=CURRENT_TIMESTAMP
 WHERE module_key='channel_portfolio_dashboard';
