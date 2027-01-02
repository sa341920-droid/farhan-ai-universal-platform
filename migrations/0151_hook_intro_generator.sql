PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_hook_intro_generations (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 topic TEXT NOT NULL,
 audience TEXT NOT NULL,
 benefit TEXT NOT NULL,
 platform TEXT NOT NULL CHECK(platform IN ('youtube','instagram','tiktok','facebook','linkedin','x','general')),
 tone TEXT NOT NULL CHECK(tone IN ('curious','professional','friendly','urgent','educational','storytelling')),
 language TEXT NOT NULL DEFAULT 'Roman Urdu',
 generated_json TEXT NOT NULL,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_hook_intro_workspace_created ON v2_hook_intro_generations(workspace_id,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='RULE_BASED_GENERATION',test_evidence='Workspace-scoped hook and intro generator produces three hook variants, three opening intros and CTA using topic, audience, benefit, tone, platform and language; persists generated results. Rule-based templates only, not an external AI provider. UI public/hook-intro-generator.html; API functions/api/v2/hook-intro-generator.js; tests scripts/test-hook-intro-generator.mjs; migration 0151.',updated_at=CURRENT_TIMESTAMP WHERE module_key='hook_and_intro_generator';
