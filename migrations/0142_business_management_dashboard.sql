PRAGMA foreign_keys = ON;
-- Unified dashboard presents existing workspace-scoped KPI, finance, inventory and channel portfolio data.
UPDATE v2_module_registry
 SET status='IMPLEMENTED',
     frontend_status='IMPLEMENTED',
     backend_status='IMPLEMENTED',
     database_status='IMPLEMENTED',
     permission_status='IMPLEMENTED',
     integration_status='INTERNAL_WORKSPACE_APIS',
     test_evidence='Unified workspace dashboard combines authenticated business KPI aggregation with existing reports/summary and channel portfolio APIs; preserves currency separation and metric definitions, and labels saved/manual versus verified values. API functions/api/v2/business-management-dashboard.js; UI public/business-management-dashboard.html; scripts/test-business-management-dashboard.mjs; migration 0142.',
     updated_at=CURRENT_TIMESTAMP
 WHERE module_key='business_management_dashboard';
