PRAGMA foreign_keys = ON;
-- Audience insights are calculated from existing manually recorded, workspace-scoped social metric snapshots.
UPDATE v2_module_registry
 SET status='IMPLEMENTED',
     frontend_status='IMPLEMENTED',
     backend_status='IMPLEMENTED',
     database_status='IMPLEMENTED',
     permission_status='IMPLEMENTED',
     integration_status='MANUAL_SNAPSHOT_DATA',
     test_evidence='Workspace-scoped audience analytics API aggregates v2_social_metrics_snapshots per account/channel, latest audience/reach/video-view metrics, follower change versus previous snapshot and engagement rate; public/audience-analytics.html; scripts/test-audience-analytics.mjs. Data is manually entered; live provider sync and demographics are not claimed.',
     updated_at=CURRENT_TIMESTAMP
 WHERE module_key='audience_analytics';
