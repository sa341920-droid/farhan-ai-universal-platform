PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_tax_rates (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 tax_code TEXT NOT NULL, name TEXT NOT NULL, rate_percent REAL NOT NULL CHECK(rate_percent>=0 AND rate_percent<=100),
 tax_type TEXT NOT NULL DEFAULT 'exclusive' CHECK(tax_type IN ('exclusive','inclusive')),
 country_code TEXT NOT NULL DEFAULT 'PK', region TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT 'general',
 effective_from TEXT NOT NULL, effective_to TEXT, is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
 is_default INTEGER NOT NULL DEFAULT 0 CHECK(is_default IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(workspace_id,tax_code),
 CHECK(effective_to IS NULL OR effective_to>=effective_from)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_tax_default ON v2_tax_rates(workspace_id) WHERE is_default=1;
CREATE INDEX IF NOT EXISTS idx_v2_tax_active ON v2_tax_rates(workspace_id,is_active,effective_from,effective_to);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped tax rate profiles with inclusive/exclusive calculation, jurisdiction/category/effective dates, single default rate, active controls, manager permissions, audit, UI and scripts/test-tax-settings.mjs; migration 0033. No FBR/government filing integration or legal tax advice.',updated_at=CURRENT_TIMESTAMP WHERE module_key='tax_settings';
