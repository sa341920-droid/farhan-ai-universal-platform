import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { hash } from "../functions/_v2/shared.js";
import { onRequestPatch } from "../functions/api/v2/brands.js";

if (!globalThis.crypto) globalThis.crypto = webcrypto;

async function invoke(workspaceStatus) {
  const token = "brand-route-test-session";
  const tokenHash = await hash(token);
  const executed = [];
  const env = {
    DB: {
      prepare(sql) {
        return {
          bind(...args) {
            return {
              first: async () => {
                if (sql.includes("FROM v2_sessions s JOIN v2_users u")) {
                  assert.equal(args[0], tokenHash);
                  return { id: "user-1", email: "owner@example.test", display_name: "Owner", role: "owner" };
                }
                if (sql.startsWith("SELECT workspace_id FROM v2_brands")) {
                  assert.equal(args[0], "brand-1");
                  return { workspace_id: "workspace-1" };
                }
                if (sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w")) {
                  assert.deepEqual(args, ["workspace-1", "user-1"]);
                  return { role: "manager", status: workspaceStatus };
                }
                throw new Error("Unexpected first() query: " + sql);
              },
              run: async () => {
                executed.push(sql);
                return { meta: { changes: 1 } };
              }
            };
          }
        };
      }
    }
  };
  const request = new Request("https://platform.example/api/v2/brands", {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
      cookie: "farhan_v2_session=" + encodeURIComponent(token)
    },
    body: JSON.stringify({ id: "brand-1", name: "Updated brand" })
  });
  const response = await onRequestPatch({ request, env });
  return { response, executed };
}

test("brand PATCH rejects an inactive workspace and performs no write", async () => {
  const { response, executed } = await invoke("suspended");
  assert.equal(response.status, 403);
  assert.equal(executed.some(sql => sql.startsWith("UPDATE v2_brands")), false);
});

test("brand PATCH allows a manager in an active workspace", async () => {
  const { response, executed } = await invoke("active");
  assert.equal(response.status, 200);
  assert.equal(executed.some(sql => sql.startsWith("UPDATE v2_brands")), true);
});
