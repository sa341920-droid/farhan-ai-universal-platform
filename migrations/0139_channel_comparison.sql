PRAGMA foreign_keys = ON;
-- Comparison is based only on workspace channel records and connection/monetization metadata.
UPDATE v2_module_registry
 SET status='IMPLEMENTED',
     frontend_status='IMPLEMENTED',
     backend_status='IMPLEMENTED',
     database_status='IMPLEMENTED',
     permission_status='IMPLEMENTED',
     integration_status='INTERNAL_DATABASE',
     test_evidence='Authenticated workspace-scoped channel comparison dashboard uses functions/api/v2/channel-portfolio.js aggregates over v2_channels for platform distribution, connection states and saved monetization labels. Non-members are denied; no provider analytics, audience, views or earnings are inferred. UI public/channel-comparison.html; tests scripts/test-channel-comparison.mjs.',
     updated_at=CURRENT_TIMESTAMP
 WHERE module_key='channel_comparison';
