PRAGMA foreign_keys = ON;
CREATE INDEX IF NOT EXISTS idx_v2_orders_kpi_date ON v2_orders(workspace_id,created_at,status);
CREATE INDEX IF NOT EXISTS idx_v2_leads_kpi_date ON v2_leads(workspace_id,created_at,status);
CREATE INDEX IF NOT EXISTS idx_v2_clients_kpi_date ON v2_clients(workspace_id,created_at,status);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped KPI dashboard aggregating orders, clients, leads, products, verified financial transactions and manually recorded ad spend/budgets with explicit metric definitions and currency separation; read-only API, indexes, UI and automated tests; migration 0072.',updated_at=CURRENT_TIMESTAMP WHERE module_key='business_kpi_dashboard';
