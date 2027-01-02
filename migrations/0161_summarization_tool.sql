PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_summaries (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL DEFAULT 'Untitled summary',
 summary_text TEXT NOT NULL,
 source_characters INTEGER NOT NULL CHECK(source_characters>=0),
 source_sentences INTEGER NOT NULL CHECK(source_sentences>=0),
 summary_sentences INTEGER NOT NULL CHECK(summary_sentences>=0),
 compression_percent REAL NOT NULL DEFAULT 0,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_summaries_workspace_created ON v2_summaries(workspace_id,created_at DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='LOCAL_EXTRACTIVE_SUMMARIZATION',test_evidence='Workspace-scoped extractive summarizer ranks and selects original source sentences using term frequency, preserves original sentence order, reports compression and saves summary history without retaining full source text. No generative AI or translation claim. UI public/summarization-tool.html; API functions/api/v2/summarization-tool.js; tests scripts/test-summarization-tool.mjs; migration 0161.',updated_at=CURRENT_TIMESTAMP WHERE module_key='summarization_tool';
