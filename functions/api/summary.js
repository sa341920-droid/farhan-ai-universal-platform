import { json } from "../_shared.js";

const schema = [
  "CREATE TABLE IF NOT EXISTS conversations (id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT 'New conversation', language TEXT NOT NULL DEFAULT 'en', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL, provider TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE)",
  "CREATE TABLE IF NOT EXISTS memory_items (id TEXT PRIMARY KEY, category TEXT NOT NULL DEFAULT 'general', content TEXT NOT NULL, approved INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'open', priority TEXT NOT NULL DEFAULT 'normal', due_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE TABLE IF NOT EXISTS customers (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT DEFAULT '', email TEXT DEFAULT '', notes TEXT DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, customer_id TEXT, title TEXT NOT NULL, amount REAL NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending', payment_status TEXT NOT NULL DEFAULT 'unverified', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(customer_id) REFERENCES customers(id))",
  "CREATE TABLE IF NOT EXISTS ledger (id TEXT PRIMARY KEY, entry_type TEXT NOT NULL CHECK(entry_type IN ('income','expense')), amount REAL NOT NULL CHECK(amount >= 0), description TEXT NOT NULL, reference_id TEXT, verified INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE TABLE IF NOT EXISTS diagnostic_events (id TEXT PRIMARY KEY, level TEXT NOT NULL, component TEXT NOT NULL, message TEXT NOT NULL, resolved INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE TABLE IF NOT EXISTS automation_jobs (id TEXT PRIMARY KEY, name TEXT NOT NULL, cadence TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 0, last_run TEXT, next_run TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE TABLE IF NOT EXISTS audit_log (id TEXT PRIMARY KEY, actor TEXT NOT NULL DEFAULT 'system', action TEXT NOT NULL, target TEXT, details TEXT DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id)",
  "CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status)",
  "CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)",
  "CREATE INDEX IF NOT EXISTS idx_ledger_created ON ledger(created_at)"
];

export async function onRequestGet({ env }) {
  if (!env.DB) {
    return json({ error: "D1 binding DB is not configured", setupRequired: true }, 503);
  }

  try {
    // Idempotent bootstrap copied from migrations/0001_initial.sql.
    // CREATE IF NOT EXISTS preserves all existing tables and rows.
    for (const statement of schema) {
      await env.DB.prepare(statement).run();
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
    out.migration = "0001_initial.sql applied idempotently";
    return json(out);
  } catch (error) {
    return json({
      error: "D1 schema bootstrap or summary query failed.",
      detail: String(error?.message || error),
      setupRequired: true
    }, 503);
  }
}
