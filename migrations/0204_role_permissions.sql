PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_workspace_role_permissions (
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 role TEXT NOT NULL CHECK(role IN ('admin','manager','editor','viewer')),
 permission_key TEXT NOT NULL CHECK(length(permission_key) BETWEEN 3 AND 80),
 allowed INTEGER NOT NULL CHECK(allowed IN (0,1)),
 changed_by TEXT NOT NULL REFERENCES v2_users(id),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(workspace_id,role,permission_key)
);
CREATE INDEX IF NOT EXISTS idx_v2_role_permissions_lookup
 ON v2_workspace_role_permissions(workspace_id,role,permission_key);
UPDATE v2_module_registry
SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='IMPLEMENTED',
 test_evidence='migrations/0204_role_permissions.sql; functions/api/v2/role-permissions.js; functions/_v2/shared.js; scripts/test-role-permissions.mjs; granular permission enforcement in products/customers/orders/ledger APIs; public/app.js role permission UI; scripts/test-role-permissions.mjs; scripts/test-role-permissions-ui.mjs',
 updated_at=CURRENT_TIMESTAMP
WHERE module_key='role_and_permission_manager';
