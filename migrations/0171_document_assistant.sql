PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_workspace_documents (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 category TEXT NOT NULL CHECK(category IN ('sop','proposal','contract','meeting_notes','policy','marketing','other')),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','review','approved','archived')),
 content TEXT NOT NULL,
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 updated_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_workspace_document_versions (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 document_id TEXT NOT NULL REFERENCES v2_workspace_documents(id) ON DELETE CASCADE,
 version_number INTEGER NOT NULL CHECK(version_number>0),
 content TEXT NOT NULL,
 change_note TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(document_id,version_number)
);
CREATE INDEX IF NOT EXISTS idx_v2_workspace_documents_workspace_status ON v2_workspace_documents(workspace_id,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_workspace_document_versions_document ON v2_workspace_document_versions(document_id,version_number DESC);
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='WORKSPACE_DOCUMENT_VERSIONING',test_evidence='Workspace-scoped document editor for SOPs, proposals, contracts, meeting notes, policies and marketing docs; draft/review/approved/archived lifecycle; version snapshots and manager approval controls. Creator can edit own drafts. UI public/document-assistant.html; API functions/api/v2/document-assistant.js; tests scripts/test-document-assistant.mjs; migration 0171.',updated_at=CURRENT_TIMESTAMP WHERE module_key='document_assistant';
