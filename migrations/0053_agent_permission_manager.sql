PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_agent_permission_grants (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 agent_id TEXT NOT NULL, user_id TEXT NOT NULL,
 permission TEXT NOT NULL CHECK(permission IN ('view','edit','execute','approve')),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','revoked')),
 reason TEXT NOT NULL DEFAULT '', expires_at TEXT, granted_by TEXT NOT NULL REFERENCES v2_users(id),
 revoked_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,agent_id,user_id,permission),
 FOREIGN KEY(agent_id,workspace_id) REFERENCES v2_specialist_agents(id,workspace_id) ON DELETE CASCADE,
 FOREIGN KEY(workspace_id,user_id) REFERENCES v2_workspace_members(workspace_id,user_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_v2_agent_permission_grants ON v2_agent_permission_grants(workspace_id,agent_id,status,permission);
CREATE INDEX IF NOT EXISTS idx_v2_agent_permission_users ON v2_agent_permission_grants(workspace_id,user_id,status);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped per-agent grants for view/edit/execute/approve, active member and agent validation, expiry, revocation/regrant, audit, manager-only grant management, UI and tests; migration 0053. Grants are stored but not yet wired into an agent execution runtime.',updated_at=CURRENT_TIMESTAMP WHERE module_key='agent_permission_manager';
