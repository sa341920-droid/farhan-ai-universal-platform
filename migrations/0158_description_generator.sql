PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_generated_descriptions (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 item_name TEXT NOT NULL,
 item_type TEXT NOT NULL CHECK(item_type IN ('product','service','video','course','business','other')),
 audience TEXT NOT NULL,
 tone TEXT NOT NULL CHECK(tone IN ('professional','friendly','premium','simple','persuasive')),
 language TEXT NOT NULL DEFAULT 'Roman Urdu',
 descriptions_json TEXT NOT NULL,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_generated_descriptions_workspace_created ON v2_generated_descriptions(workspace_id,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='RULE_BASED_DESCRIPTION_DRAFTS',test_evidence='Workspace-scoped description generator creates short, standard and SEO-oriented drafts from item type, audience, user-provided features, keywords, tone, language and CTA; saves history. Rule-based templates only, not external AI inference. UI public/description-generator.html; API functions/api/v2/description-generator.js; tests scripts/test-description-generator.mjs; migration 0158.',updated_at=CURRENT_TIMESTAMP WHERE module_key='description_generator';
