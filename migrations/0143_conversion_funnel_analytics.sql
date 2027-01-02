PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_conversion_funnel_events (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 lead_id TEXT NOT NULL REFERENCES v2_sales_leads(id) ON DELETE CASCADE,
 from_stage TEXT,
 to_stage TEXT NOT NULL CHECK(to_stage IN ('lead','contacted','qualified','proposal','negotiation','won','lost')),
 changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v2_conversion_funnel_workspace_stage
 ON v2_conversion_funnel_events(workspace_id,to_stage,changed_at);
CREATE INDEX IF NOT EXISTS idx_v2_conversion_funnel_workspace_lead
 ON v2_conversion_funnel_events(workspace_id,lead_id,changed_at);
-- Preserve a baseline for existing leads; earlier transitions are not reconstructed.
INSERT OR IGNORE INTO v2_conversion_funnel_events(id,workspace_id,lead_id,from_stage,to_stage,changed_at)
 SELECT 'baseline-'||id,workspace_id,id,NULL,stage,created_at FROM v2_sales_leads;
CREATE TRIGGER IF NOT EXISTS trg_v2_conversion_funnel_lead_insert
AFTER INSERT ON v2_sales_leads
BEGIN
 INSERT INTO v2_conversion_funnel_events(id,workspace_id,lead_id,from_stage,to_stage,changed_at)
 VALUES(lower(hex(randomblob(16))),NEW.workspace_id,NEW.id,NULL,NEW.stage,NEW.created_at);
END;
CREATE TRIGGER IF NOT EXISTS trg_v2_conversion_funnel_stage_update
AFTER UPDATE OF stage ON v2_sales_leads
WHEN OLD.stage<>NEW.stage
BEGIN
 INSERT INTO v2_conversion_funnel_events(id,workspace_id,lead_id,from_stage,to_stage,changed_at)
 VALUES(lower(hex(randomblob(16))),NEW.workspace_id,NEW.id,OLD.stage,NEW.stage,CURRENT_TIMESTAMP);
END;
UPDATE v2_module_registry
 SET status='IMPLEMENTED',
     frontend_status='IMPLEMENTED',
     backend_status='IMPLEMENTED',
     database_status='IMPLEMENTED',
     permission_status='IMPLEMENTED',
     integration_status='INTERNAL_SALES_PIPELINE',
     test_evidence='Workspace-scoped conversion funnel analytics records lead baseline stages and every subsequent v2_sales_leads stage transition via SQLite triggers; aggregates unique leads reaching each stage, win/loss counts and transition counts. UI public/conversion-funnel-analytics.html; API functions/api/v2/conversion-funnel-analytics.js; tests scripts/test-conversion-funnel-analytics.mjs; migration 0143. Historical transitions before migration are not reconstructed.',
     updated_at=CURRENT_TIMESTAMP
 WHERE module_key='conversion_funnel_analytics';
