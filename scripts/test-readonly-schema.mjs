import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet as summaryGet } from "../functions/api/summary.js";
import { onRequestGet as healthGet } from "../functions/api/health.js";

const columns = {
  tasks: ["id","title","description","status","priority","due_at","created_at","updated_at"],
  customers: ["id","name","phone","email","notes","created_at"],
  orders: ["id","customer_id","title","amount","status","payment_status","created_at"],
  memory_items: ["id","category","content","approved","created_at"],
  diagnostic_events: ["id","level","component","message","resolved","created_at"],
  ledger: ["id","entry_type","amount","description","reference_id","verified","created_at"]
};

function fakeDB(overrides = {}) {
  const calls = [];
  const schema = { ...columns, ...overrides };
  return {
    calls,
    prepare(sql) {
      calls.push(sql);
      return {
        all: async () => {
          const match = sql.match(/^PRAGMA table_info\('([^']+)'\)$/);
          if (match) return { results: (schema[match[1]] || []).map(name => ({ name })) };
          throw new Error("Unexpected .all query: " + sql);
        },
        first: async () => {
          if (sql === "SELECT 1") return { ok: 1 };
          if (sql.includes("COUNT(*) AS n")) return { n: 0 };
          if (sql.includes("SUM(CASE")) return { income: 0, expense: 0 };
          throw new Error("Unexpected .first query: " + sql);
        },
        run: async () => { throw new Error("Unexpected database write: " + sql); }
      };
    }
  };
}

test("summary endpoint refuses incompatible schema without running DDL or writes", async () => {
  const db = fakeDB({ memory_items: ["id","category","memory_key","memory_value"] });
  const response = await summaryGet({ env: { DB: db } });
  const result = await response.json();
  assert.equal(response.status, 503);
  assert.equal(result.code, "D1_SCHEMA_INCOMPATIBLE");
  assert.ok(result.schemaProblems.some(problem => problem.table === "memory_items"));
  assert.ok(db.calls.every(sql => sql.startsWith("PRAGMA table_info(")));
});

test("summary endpoint reads counts only when every required column exists", async () => {
  const db = fakeDB();
  const response = await summaryGet({ env: { DB: db } });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.schema, "compatible");
  assert.equal(result.tasks, 0);
  assert.ok(db.calls.every(sql => sql.startsWith("PRAGMA table_info(") || sql.startsWith("SELECT ")));
});

test("health endpoint reports missing columns, not just existing table names", async () => {
  const db = fakeDB({ orders: ["id","customer_id","description","amount","status","created_at"] });
  const response = await healthGet({ env: { DB: db, AI: {} } });
  const result = await response.json();
  assert.equal(response.status, 503);
  assert.equal(result.status, "needs_setup");
  assert.ok(result.missingColumns.includes("orders.title"));
  assert.equal(result.checks.d1Schema, false);
});

test("health endpoint reports ready only when schema and Access config are present", async () => {
  const db = fakeDB();
  const response = await healthGet({
    env: {
      DB: db,
      AI: {},
      CF_ACCESS_TEAM_DOMAIN: "https://example.cloudflareaccess.com",
      CF_ACCESS_AUD: "test-audience",
      ACCESS_OWNER_EMAILS: "owner@example.com"
    }
  });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.status, "ready");
  assert.equal(result.checks.apiAuthentication, true);
  assert.deepEqual(result.missingColumns, []);
});
