PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_subtitle_projects (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 language TEXT NOT NULL DEFAULT 'Roman Urdu',
 words_per_caption INTEGER NOT NULL CHECK(words_per_caption BETWEEN 3 AND 20),
 cue_count INTEGER NOT NULL CHECK(cue_count>=1),
 srt_text TEXT NOT NULL,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_subtitle_projects_workspace_created ON v2_subtitle_projects(workspace_id,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='TRANSCRIPT_TO_SRT',test_evidence='Workspace-scoped subtitle generator converts user-supplied transcript into numbered SRT cues with configurable words per caption and estimated timing; stores SRT output and history. It does not transcribe audio or synchronize speech automatically. UI public/subtitle-generator.html; API functions/api/v2/subtitle-generator.js; tests scripts/test-subtitle-generator.mjs; migration 0153.',updated_at=CURRENT_TIMESTAMP WHERE module_key='subtitle_generator';
