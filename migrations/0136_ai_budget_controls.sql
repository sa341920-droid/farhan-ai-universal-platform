PRAGMA foreign_keys = ON;
-- Workspace-level daily/monthly AI spend controls based on recorded usage events.
CREATE TABLE IF NOT EXISTS v2_ai_budgets (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 period TEXT NOT NULL CHECK(period IN ('daily','monthly')),
 budget_amount REAL NOT NULL CHECK(budget_amount>0),
 currency TEXT NOT NULL DEFAULT 'PKR' CHECK(length(currency)=3),
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 hard_limit_enabled INTEGER NOT NULL DEFAULT 1 CHECK(hard_limit_enabled IN (0,1)),
 updated_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,period)
);
CREATE INDEX IF NOT EXISTS idx_v2_ai_budgets_workspace_enabled
 ON v2_ai_budgets(workspace_id,enabled,period);
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='Workspace daily/monthly AI spend budgets with currency, hard-limit controls and model-selection blocking based on recorded usage; scripts/test-ai-budget-controls.mjs; migration 0136. Live provider execution is still separately configured.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='ai_budget_and_quota_controls';
