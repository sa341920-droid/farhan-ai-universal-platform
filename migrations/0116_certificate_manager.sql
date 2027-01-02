PRAGMA foreign_keys = ON;
-- Course certificates can only be issued for completed workspace enrollments.
CREATE TABLE IF NOT EXISTS v2_course_certificates (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 enrollment_id TEXT NOT NULL REFERENCES v2_course_enrollments(id) ON DELETE RESTRICT,
 certificate_number TEXT NOT NULL,
 recipient_name TEXT NOT NULL,
 recipient_email TEXT NOT NULL,
 course_title TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'issued' CHECK(status IN ('issued','revoked')),
 issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 issued_by TEXT NOT NULL REFERENCES v2_users(id),
 notes TEXT NOT NULL DEFAULT '',
 UNIQUE(workspace_id,certificate_number),
 UNIQUE(workspace_id,enrollment_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_course_certificates_workspace
 ON v2_course_certificates(workspace_id,status,issued_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_certificate_enrollment_guard
BEFORE INSERT ON v2_course_certificates
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM v2_course_enrollments e
  WHERE e.id=NEW.enrollment_id AND e.workspace_id=NEW.workspace_id AND e.status='completed'
 ) THEN RAISE(ABORT,'certificate requires completed enrollment in workspace') END;
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',
 database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',
 test_evidence='Workspace-scoped certificate issuance for completed course enrollments, unique certificate numbers, recipient/course snapshots, revoke status, print-ready UI and scripts/test-certificates.mjs; migration 0116. External credential verification and PDF signing are separate.',
 updated_at=CURRENT_TIMESTAMP
 WHERE module_key='certificate_manager';
