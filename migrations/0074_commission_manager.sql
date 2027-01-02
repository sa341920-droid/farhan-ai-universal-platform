PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS v2_commission_payouts (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 conversion_id TEXT NOT NULL REFERENCES v2_affiliate_conversions(id) ON DELETE RESTRICT,
 amount REAL NOT NULL CHECK(amount>=0),
 currency TEXT NOT NULL CHECK(length(currency)=3),
 payment_method TEXT NOT NULL,
 payment_reference TEXT NOT NULL,
 paid_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 paid_by TEXT NOT NULL REFERENCES v2_users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(workspace_id,conversion_id)
);
CREATE INDEX IF NOT EXISTS idx_v2_commission_payouts_workspace_date ON v2_commission_payouts(workspace_id,paid_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_v2_commission_payout_match BEFORE INSERT ON v2_commission_payouts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM v2_affiliate_conversions c WHERE c.id=NEW.conversion_id AND c.workspace_id=NEW.workspace_id AND c.status='paid' AND c.commission_amount=NEW.amount AND c.currency=NEW.currency) THEN RAISE(ABORT,'commission payout must match a paid workspace conversion') END;
END;
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED',test_evidence='Workspace-scoped affiliate commission totals by currency/status, approved commission payout recording with payment method/reference, atomic conversion paid transition, unique payout per conversion, database matching trigger, manager permissions, audit events, UI and automated tests; migration 0074. Payout is manually recorded, not sent.',updated_at=CURRENT_TIMESTAMP WHERE module_key='commission_manager';
