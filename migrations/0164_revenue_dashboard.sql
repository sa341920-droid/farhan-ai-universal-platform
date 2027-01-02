PRAGMA foreign_keys = ON;
-- Revenue dashboard reads existing workspace KPI and verified finance data; it does not duplicate financial ledger entries.
UPDATE v2_module_registry
 SET status='IMPLEMENTED',
     frontend_status='IMPLEMENTED',
     backend_status='IMPLEMENTED',
     database_status='IMPLEMENTED',
     permission_status='IMPLEMENTED',
     integration_status='EXISTING_VERIFIED_KPI_API',
     test_evidence='Workspace revenue dashboard consumes business-kpis API with selectable date range and separates recorded order billed/paid totals from verified finance by currency, manually entered ad spend, planned campaign budgets and estimated lead pipeline. Does not infer currency for orders or treat leads/budgets as revenue. UI public/revenue-dashboard.html; API functions/api/v2/business-kpis.js; tests scripts/test-revenue-dashboard.mjs; migration 0164.',
     updated_at=CURRENT_TIMESTAMP
 WHERE module_key='revenue_dashboard';
