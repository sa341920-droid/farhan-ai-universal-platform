import { json } from "../_shared.js";

export async function onRequestGet({ env }) {
  let db = false, dbError = null, schemaReady = false, missingTables = [];
  try {
    if (!env.DB) throw new Error("DB binding missing");
    await env.DB.prepare("SELECT 1").first();
    db = true;
    const required = ["tasks", "customers", "orders", "memory_items", "diagnostic_events", "ledger"];
    const rows = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
    const existing = new Set((rows.results || []).map(row => row.name));
    missingTables = required.filter(name => !existing.has(name));
    schemaReady = missingTables.length === 0;
  } catch (e) { dbError = String(e?.message || e); }

  const providers = [];
  if (env.AI) providers.push("cloudflare");
  if (env.GEMINI_API_KEY) providers.push("gemini");
  if (env.DEEPSEEK_API_KEY) providers.push("deepseek");
  if (env.OPENAI_API_KEY) providers.push("openai");

  const status = !db || !schemaReady ? "needs_setup" : providers.length ? "ready" : "degraded";
  return json({
    app: "FARHAN AI Universal Platform",
    status,
    checks: {
      api: true,
      d1: db,
      d1Schema: schemaReady,
      workersAI: !!env.AI,
      gemini: !!env.GEMINI_API_KEY,
      deepseek: !!env.DEEPSEEK_API_KEY,
      openai: !!env.OPENAI_API_KEY,
      apiAuthentication: false
    },
    configuredProviders: providers,
    missingTables,
    dbError,
    warnings: [
      ...(providers.length ? [] : ["No AI provider is configured; AI chat will not work until a provider is connected."]),
      "Provider presence is configuration-only; live inference has not been tested by this health endpoint.",
      "Production API authentication/role permissions are not implemented; do not enter real customer, staff, or financial data until access control is configured."
    ],
    timestamp: new Date().toISOString()
  }, db && schemaReady ? 200 : 503);
}
