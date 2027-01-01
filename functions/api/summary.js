import { json } from "../_shared.js";

const requiredColumns = {
  tasks: ["id", "title", "description", "status", "priority", "due_at", "created_at", "updated_at"],
  customers: ["id", "name", "phone", "email", "notes", "created_at"],
  orders: ["id", "customer_id", "title", "amount", "status", "payment_status", "created_at"],
  memory_items: ["id", "category", "content", "approved", "created_at"],
  diagnostic_events: ["id", "level", "component", "message", "resolved", "created_at"],
  ledger: ["id", "entry_type", "amount", "description", "reference_id", "verified", "created_at"]
};

async function inspectSchema(db) {
  const problems = [];
  for (const [table, expected] of Object.entries(requiredColumns)) {
    const rows = await db.prepare("PRAGMA table_info('" + table + "')").all();
    const actual = new Set((rows.results || []).map(row => row.name));
    if (!actual.size) problems.push({ table, missingTable: true, missingColumns: expected });
    else {
      const missing = expected.filter(column => !actual.has(column));
      if (missing.length) problems.push({ table, missingTable: false, missingColumns: missing });
    }
  }
  return problems;
}

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ error: "D1 binding DB is not configured.", code: "D1_NOT_CONFIGURED" }, 503);

  try {
    // Read-only schema inspection. This endpoint must never create or alter Production tables.
    const schemaProblems = await inspectSchema(env.DB);
    if (schemaProblems.length) {
      return json({
        error: "The connected D1 database does not match the application schema. No database changes were made.",
        code: "D1_SCHEMA_INCOMPATIBLE",
        schemaProblems,
        setupRequired: true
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
    out.schema = "compatible";
    out.migration = "read-only schema validation; no migration executed";
    return json(out);
  } catch (error) {
    return json({
      error: "D1 schema inspection or summary query failed. No schema migration was attempted.",
      code: "D1_SUMMARY_FAILED",
      detail: String(error?.message || error),
      setupRequired: true
    }, 503);
  }
}
