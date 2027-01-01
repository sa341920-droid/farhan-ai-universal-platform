import { json } from "../_shared.js";

export async function onRequestGet({ env }) {
  if (!env.DB) {
    return json({ error: "D1 binding DB is not configured", setupRequired: true }, 503);
  }

  try {
    const requiredTables = ["tasks", "customers", "orders", "memory_items", "diagnostic_events", "ledger"];
    const tableRows = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type='table'"
    ).all();
    const existing = new Set((tableRows.results || []).map(row => row.name));
    const missingTables = requiredTables.filter(name => !existing.has(name));

    if (missingTables.length) {
      return json({
        error: "D1 database is reachable, but the application tables are missing.",
        setupRequired: true,
        missingTables,
        nextStep: "Apply migrations/0001_initial.sql to the production D1 database."
      }, 503);
    }

    const queries = [
      ["tasks", "SELECT COUNT(*) AS n FROM tasks"],
      ["customers", "SELECT COUNT(*) AS n FROM customers"],
      ["orders", "SELECT COUNT(*) AS n FROM orders"],
      ["memory", "SELECT COUNT(*) AS n FROM memory_items"],
      ["diagnostics", "SELECT COUNT(*) AS n FROM diagnostic_events WHERE resolved=0"]
    ];

    const out = {};
    for (const [key, sql] of queries) {
      const row = await env.DB.prepare(sql).first();
      out[key] = row?.n ?? 0;
    }

    const money = await env.DB.prepare(
      "SELECT COALESCE(SUM(CASE WHEN entry_type='income' AND verified=1 THEN amount ELSE 0 END),0) AS income, COALESCE(SUM(CASE WHEN entry_type='expense' AND verified=1 THEN amount ELSE 0 END),0) AS expense FROM ledger"
    ).first();

    out.verifiedIncome = money?.income ?? 0;
    out.verifiedExpense = money?.expense ?? 0;
    out.verifiedNet = out.verifiedIncome - out.verifiedExpense;
    out.database = "connected";
    out.schema = "ready";
    return json(out);
  } catch (error) {
    return json({
      error: "D1 summary query failed.",
      detail: String(error?.message || error),
      setupRequired: true
    }, 503);
  }
}
