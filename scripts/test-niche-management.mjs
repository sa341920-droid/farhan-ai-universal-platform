import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { hash } from "../functions/_v2/shared.js";
import { onRequestPatch, onRequestDelete } from "../functions/api/v2/niches.js";
if (!globalThis.crypto) globalThis.crypto = webcrypto;

async function invoke({ method = "PATCH", role = "manager", system = false, deleteConflict = false, body = { name: "Updated niche" } } = {}) {
  const token = "niche-edit-test";
  const tokenHash = await hash(token);
  const writes = [];
  const env = {
    DB: {
      prepare(sql) {
        return {
          bind(...args) {
            return {
              async first() {
                if (sql.includes("FROM v2_sessions s JOIN v2_users u")) {
                  assert.equal(args[0], tokenHash);
                  return { id: "user-1", email: "owner@example.test", display_name: "Owner", role: "owner" };
                }
                if (sql.includes("SELECT id,name,is_system,workspace_id FROM v2_niches")) {
                  return { id: "niche-1", name: "Original", is_system: system ? 1 : 0, workspace_id: system ? null : "workspace-1" };
                }
                if (sql.includes("SELECT id,is_system,workspace_id FROM v2_niches")) {
                  return { id: "niche-1", is_system: system ? 1 : 0, workspace_id: system ? null : "workspace-1" };
                }
                if (sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w")) {
                  return role ? { role, status: "active" } : null;
                }
                throw new Error("Unexpected first query: " + sql);
              },
              async run() {
                writes.push({ sql, args });
                if (deleteConflict && sql.startsWith("DELETE FROM v2_niches")) throw new Error("FOREIGN KEY constraint failed");
                return { meta: { changes: 1 } };
              }
            };
          }
        };
      }
    }
  };
  const request = new Request("https://platform.example/api/v2/niches", {
    method,
    headers: { "content-type": "application/json", cookie: "farhan_v2_session=" + token },
    body: JSON.stringify({ id: "niche-1", ...body })
  });
  const handler = method === "DELETE" ? onRequestDelete : onRequestPatch;
  return { response: await handler({ request, env }), writes };
}

test("manager can rename a workspace niche", async () => {
  const { response, writes } = await invoke();
  assert.equal(response.status, 200);
  assert.ok(writes.some(x => x.sql.startsWith("UPDATE v2_niches")));
});
test("viewer cannot edit workspace niche", async () => {
  const { response, writes } = await invoke({ role: "viewer" });
  assert.equal(response.status, 403);
  assert.equal(writes.length, 0);
});
test("system niche cannot be edited or deleted", async () => {
  const edit = await invoke({ system: true });
  const del = await invoke({ method: "DELETE", system: true });
  assert.equal(edit.response.status, 403);
  assert.equal(del.response.status, 403);
});
test("niche used by channels cannot be deleted", async () => {
  const { response } = await invoke({ method: "DELETE", deleteConflict: true });
  assert.equal(response.status, 409);
});
test("manager can delete an unused workspace niche", async () => {
  const { response, writes } = await invoke({ method: "DELETE" });
  assert.equal(response.status, 200);
  assert.ok(writes.some(x => x.sql.startsWith("DELETE FROM v2_niches")));
});
