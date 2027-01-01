import { json } from "../_shared.js";

const requiredColumns = {
  tasks: ["id", "title", "description", "status", "priority", "due_at", "created_at", "updated_at"],
  customers: ["id", "name", "phone", "email", "notes", "created_at"],
  orders: ["id", "customer_id", "title", "amount", "status", "payment_status", "created_at"],
  memory_items: ["id", "category", "content", "approved", "created_at"],
  diagnostic_events: ["id", "level", "component", "message", "resolved", "created_at"],
  ledger: ["id", "entry_type", "amount", "description", "reference_id", "verified", "created_at"]
};

function accessIsConfigured(env) {
  const owners = String(env.ACCESS_OWNER_EMAILS || "").split(",").map(value => value.trim()).filter(Boolean);
  const audience = String(env.CF_ACCESS_AUD || "").trim();
  const domainValue = String(env.CF_ACCESS_TEAM_DOMAIN || "").trim().replace(/\/$/, "");
  if (!owners.length || !audience || !domainValue) return false;
  try {
    const domain = new URL(domainValue);
    return domain.protocol === "https:" && !domain.username && !domain.password &&
      domain.pathname === "/" && !domain.search && !domain.hash;
  } catch { return false; }
}

export async function onRequestGet({ env }) {
  let db = false, dbError = null, schemaReady = false;
  const missingTables = [], missingColumns = [];
  try {
    if (!env.DB) throw new Error("DB binding missing");
    await env.DB.prepare("SELECT 1").first();
    db = true;
    for (const [table, expected] of Object.entries(requiredColumns)) {
      const rows = await env.DB.prepare("PRAGMA table_info('" + table + "')").all();
      const actual = new Set((rows.results || []).map(row => row.name));
      if (!actual.size) missingTables.push(table);
      else for (const column of expected) if (!actual.has(column)) missingColumns.push(table + "." + column);
    }
    schemaReady = missingTables.length === 0 && missingColumns.length === 0;
  } catch (e) { dbError = String(e?.message || e); }

  const providers = [];
  if (env.AI) providers.push("cloudflare");
  if (env.GEMINI_API_KEY) providers.push("gemini");
  if (env.DEEPSEEK_API_KEY) providers.push("deepseek");
  if (env.OPENAI_API_KEY) providers.push("openai");

  const accessConfigured = accessIsConfigured(env);
  const status = !db || !schemaReady ? "needs_setup" : providers.length && accessConfigured ? "ready" : "degraded";
  return json({
    app: "FARHAN AI Universal Platform",
    status,
    checks: {
      api: true, d1: db, d1Schema: schemaReady, workersAI: !!env.AI,
      gemini: !!env.GEMINI_API_KEY, deepseek: !!env.DEEPSEEK_API_KEY,
      openai: !!env.OPENAI_API_KEY, apiAuthentication: accessConfigured
    },
    configuredProviders: providers, missingTables, missingColumns, dbError,
    warnings: [
      ...(providers.length ? [] : ["No AI provider is configured; AI chat will not work until a provider is connected."]),
      ...(accessConfigured ? [] : ["Cloudflare Access API protection is not configured; business API routes are locked until it is configured."]),
      "Provider presence is configuration-only; live inference has not been tested by this health endpoint.",
      "Database checks validate required columns but do not verify production record integrity or migration history.",
      "Health checks are read-only and never apply schema changes."
    ],
    timestamp: new Date().toISOString()
  }, db && schemaReady ? 200 : 503);
}
