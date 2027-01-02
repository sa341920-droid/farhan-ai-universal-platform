PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_whatsapp_templates (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 template_name TEXT NOT NULL,
 language TEXT NOT NULL,
 category TEXT NOT NULL CHECK(category IN ('marketing','utility','authentication')),
 header_text TEXT NOT NULL DEFAULT '',
 body_text TEXT NOT NULL,
 footer_text TEXT NOT NULL DEFAULT '',
 buttons_json TEXT NOT NULL DEFAULT '[]',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','approved','rejected','disabled')),
 rejection_reason TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,template_name,language)
);
CREATE INDEX IF NOT EXISTS idx_v2_whatsapp_templates_workspace_status ON v2_whatsapp_templates(workspace_id,status,updated_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='WHATSAPP_TEMPLATE_LIBRARY_ONLY',test_evidence='Workspace-scoped WhatsApp template library validates lowercase template names, supported languages/categories, numbered placeholders and up to 3 allowed button types; manager-controlled review status. No Meta template submission/approval or message sending claimed. UI public/whatsapp-template-manager.html; API functions/api/v2/whatsapp-template-manager.js; tests scripts/test-whatsapp-template-manager.mjs; migration 0188.',updated_at=CURRENT_TIMESTAMP WHERE module_key='whatsapp_business_manager';
