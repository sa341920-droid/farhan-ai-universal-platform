PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_expense_budgets (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 period_month TEXT NOT NULL CHECK(length(period_month)=7 AND period_month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
 category TEXT NOT NULL CHECK(length(category)>0 AND length(category)<=120),
 currency TEXT NOT NULL CHECK(length(currency)=3),
 budget_amount REAL NOT NULL CHECK(budget_amount>0),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,period_month,category,currency)
);
CREATE INDEX IF NOT EXISTS idx_v2_expense_budgets_workspace_month ON v2_expense_budgets(workspace_id,period_month,active);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped monthly category budgets, currency-separated approved/paid expense aggregation, remaining balance and utilization alerts, manager create/update/disable, UI and automated tests; migration 0089. Does not automatically block expense submissions.',updated_at=CURRENT_TIMESTAMP WHERE module_key='expense_budget_manager';
