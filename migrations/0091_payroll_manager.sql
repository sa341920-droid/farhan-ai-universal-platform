PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_payroll_profiles (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 employee_user_id TEXT NOT NULL REFERENCES v2_users(id) ON DELETE CASCADE,
 monthly_salary REAL NOT NULL CHECK(monthly_salary>=0),
 currency TEXT NOT NULL CHECK(length(currency)=3),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 notes TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,employee_user_id)
);
CREATE TABLE IF NOT EXISTS v2_payroll_runs (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 period_month TEXT NOT NULL CHECK(length(period_month)=7 AND period_month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
 currency TEXT NOT NULL CHECK(length(currency)=3),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','paid')),
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 approved_by TEXT REFERENCES v2_users(id),
 approved_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,period_month,currency)
);
CREATE TABLE IF NOT EXISTS v2_payroll_items (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 run_id TEXT NOT NULL REFERENCES v2_payroll_runs(id) ON DELETE CASCADE,
 profile_id TEXT NOT NULL REFERENCES v2_payroll_profiles(id) ON DELETE RESTRICT,
 employee_user_id TEXT NOT NULL REFERENCES v2_users(id) ON DELETE RESTRICT,
 gross_salary REAL NOT NULL CHECK(gross_salary>=0),
 bonus REAL NOT NULL DEFAULT 0 CHECK(bonus>=0),
 deductions REAL NOT NULL DEFAULT 0 CHECK(deductions>=0),
 net_salary REAL NOT NULL CHECK(net_salary>=0),
 payment_status TEXT NOT NULL DEFAULT 'pending' CHECK(payment_status IN ('pending','paid')),
 payment_reference TEXT NOT NULL DEFAULT '',
 paid_at TEXT,
 UNIQUE(run_id,employee_user_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_payroll_profiles_workspace ON v2_payroll_profiles(workspace_id,active);
CREATE INDEX IF NOT EXISTS idx_v2_payroll_runs_workspace ON v2_payroll_runs(workspace_id,period_month DESC);
CREATE INDEX IF NOT EXISTS idx_v2_payroll_items_run ON v2_payroll_items(workspace_id,run_id);
CREATE TRIGGER IF NOT EXISTS trg_v2_payroll_profile_member BEFORE INSERT ON v2_payroll_profiles BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.employee_user_id AND m.workspace_id=NEW.workspace_id AND m.status='active') THEN RAISE(ABORT,'payroll employee must be active workspace member') END; END;
CREATE TRIGGER IF NOT EXISTS trg_v2_payroll_profile_member_update BEFORE UPDATE OF employee_user_id,workspace_id ON v2_payroll_profiles BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_workspace_members m WHERE m.user_id=NEW.employee_user_id AND m.workspace_id=NEW.workspace_id AND m.status='active') THEN RAISE(ABORT,'payroll employee must be active workspace member') END; END;
CREATE TRIGGER IF NOT EXISTS trg_v2_payroll_item_scope BEFORE INSERT ON v2_payroll_items BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_payroll_runs r JOIN v2_payroll_profiles p ON p.id=NEW.profile_id AND p.workspace_id=r.workspace_id AND p.employee_user_id=NEW.employee_user_id WHERE r.id=NEW.run_id AND r.workspace_id=NEW.workspace_id AND r.status='draft' AND r.currency=p.currency) THEN RAISE(ABORT,'payroll item must match draft run and employee profile') END; END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped employee monthly salary profiles, monthly payroll run generation, bonus/deduction adjustments, approval lifecycle and manual per-employee payment references; active-member and run/profile triggers, manager permissions, UI and automated tests; migration 0091. No bank/wallet payment is sent and attendance is not auto-converted to salary.',updated_at=CURRENT_TIMESTAMP WHERE module_key='payroll_manager';
