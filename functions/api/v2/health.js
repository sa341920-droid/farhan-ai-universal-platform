import {json} from "../../_v2/shared.js";

const REQUIRED_TABLES = [
  "v2_users","v2_sessions","v2_login_attempts","v2_products","v2_customers","v2_orders",
  "v2_order_items","v2_inventory_movements","v2_ledger_entries",
  "v2_social_drafts","v2_approvals","v2_audit_log"
];

export async function onRequestGet({env}) {
  const checks = {
    databaseBinding: Boolean(env.DB),
    ownerSetupConfigured: Boolean(env.OWNER_SETUP_KEY)
  };
  let tables = [];
  let database = "unavailable";
  if (env.DB) {
    try {
      const result = await env.DB.prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'v2_%' ORDER BY name"
      ).all();
      tables = (result.results || []).map(row => row.name);
      database = "connected";
    } catch {
      database = "query_failed";
    }
  }
  const missingTables = REQUIRED_TABLES.filter(name => !tables.includes(name));
  checks.schemaReady = database === "connected" && missingTables.length === 0;
  checks.readyForOwnerSetup = checks.databaseBinding && checks.ownerSetupConfigured && checks.schemaReady;
  const ready = checks.readyForOwnerSetup;
  return json({
    ok: true,
    service: "FARHAN AI Universal Platform v2",
    status: ready ? "ready_for_configured_owner_setup" : "configuration_required",
    checks,
    database,
    tablesFound: tables.length,
    missingTables,
    note: "This endpoint checks configuration and schema only; it does not prove full workflow, security, provider, or production readiness."
  }, 200);
}
