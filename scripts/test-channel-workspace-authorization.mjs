import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { hash } from "../functions/_v2/shared.js";
import { onRequestGet, onRequestPatch, onRequestPost } from "../functions/api/v2/channels.js";

if (!globalThis.crypto) globalThis.crypto = webcrypto;

async function invoke({ role = "manager", assignedRole = null, method = "POST", workspaceId = "workspace-1", body = {}, duplicateOnUpdate = false, assignedTo = [] } = {}) {
  const token = "channel-route-test-session";
  const tokenHash = await hash(token);
  const writes = [];
  const reads = [];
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
                if (sql.includes("SELECT workspace_id,brand_id,niche_id FROM v2_channels")) {
                  assert.deepEqual(args, ["channel-1"]);
                  return { workspace_id: workspaceId, brand_id: null, niche_id: null };
                }
                if (sql.includes("SELECT role FROM v2_channel_assignments WHERE channel_id=? AND workspace_id=? AND user_id=?")) {
                  return assignedRole ? { role: assignedRole } : null;
                }
                if (sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w")) {
                  assert.deepEqual(args, [workspaceId, "user-1"]);
                  return role ? { role, status: "active" } : null;
                }
                throw new Error("Unexpected first() query: " + sql);
              },
              all: async () => {
                reads.push(sql);
                if (sql.includes("SELECT c.*")) return { results: [{ id: "channel-1", workspace_id: workspaceId, name: "Channel" }] };
                if (sql.includes("SELECT channel_id,user_id FROM v2_channel_assignments")) return { results: assignedTo.map(user_id => ({ channel_id: "channel-1", user_id })) };
                return { results: [] };
              },
              run: async () => {
                writes.push({ sql, args });
                if (duplicateOnUpdate && sql.startsWith("UPDATE v2_channels")) throw new Error("UNIQUE constraint failed");
                return { meta: { changes: 1 } };
              }
            };
          }
        };
      }
    }
  };
  const request = new Request("https://platform.example/api/v2/channels" + (method === "GET" ? "?workspaceId=" + workspaceId : ""), {
    method,
    headers: {
      "content-type": "application/json",
      cookie: "farhan_v2_session=" + encodeURIComponent(token)
    },
    ...(method === "POST" || method === "PATCH" ? { body: JSON.stringify(method === "PATCH" ? { id: "channel-1", ...body } : { workspaceId, name: "Test channel", platform: "youtube", ...body }) } : {})
  });
  const handler = method === "GET" ? onRequestGet : method === "PATCH" ? onRequestPatch : onRequestPost;
  const response = await handler({ request, env });
  return { response, writes, reads };
}

test("channel creation is allowed for an active workspace manager", async () => {
  const { response, writes } = await invoke({ role: "manager" });
  assert.equal(response.status, 201);
  assert.equal(writes.some(x => x.sql.startsWith("INSERT INTO v2_channels")), true);
});

test("channel creation is denied for a viewer and performs no write", async () => {
  const { response, writes } = await invoke({ role: "viewer" });
  assert.equal(response.status, 403);
  assert.equal(writes.some(x => x.sql.startsWith("INSERT INTO v2_channels")), false);
});

test("channel listing does not query channel rows for a non-member workspace", async () => {
  const { response, reads } = await invoke({ role: null, method: "GET", workspaceId: "workspace-other" });
  assert.equal(response.status, 403);
  assert.equal(reads.some(sql => sql.includes("FROM v2_channels")), false);
});

test("channel metadata update is allowed for an active workspace manager", async () => {
  const { response, writes } = await invoke({ role: "manager", method: "PATCH", body: { name: "Updated channel" } });
  assert.equal(response.status, 200);
  assert.equal(writes.some(x => x.sql.startsWith("UPDATE v2_channels SET name=?")), true);
});

test("viewer cannot update channel metadata", async () => {
  const { response, writes } = await invoke({ role: "viewer", method: "PATCH", body: { name: "Unauthorized" } });
  assert.equal(response.status, 403);
  assert.equal(writes.some(x => x.sql.startsWith("UPDATE v2_channels")), false);
});

test("clients cannot forge a connected channel status", async () => {
  const { response, writes } = await invoke({ role: "manager", method: "PATCH", body: { connection_status: "connected" } });
  assert.equal(response.status, 403);
  assert.equal(writes.some(x => x.sql.startsWith("UPDATE v2_channels")), false);
});

test("channel metadata update rejects an empty channel name", async () => {
  const { response, writes } = await invoke({ role: "manager", method: "PATCH", body: { name: "   " } });
  assert.equal(response.status, 400);
  assert.equal(writes.some(x => x.sql.startsWith("UPDATE v2_channels")), false);
});

test("duplicate external account on channel update returns conflict", async () => {
  const { response } = await invoke({ role: "manager", method: "PATCH", body: { external_account_id: "duplicate-account" }, duplicateOnUpdate: true });
  assert.equal(response.status, 409);
});

test("assigned channel editor can update only channel metadata", async () => {
  const { response, writes } = await invoke({ role: "editor", assignedRole: "editor", method: "PATCH", body: { name: "Editor update" } });
  assert.equal(response.status, 200);
  assert.equal(writes.some(x => x.sql.startsWith("UPDATE v2_channels")), true);
});
test("assigned channel viewer cannot update channel metadata", async () => {
  const { response, writes } = await invoke({ role: "editor", assignedRole: "viewer", method: "PATCH", body: { name: "Viewer update" } });
  assert.equal(response.status, 403);
  assert.equal(writes.some(x => x.sql.startsWith("UPDATE v2_channels")), false);
});

test("assigned channel viewer sees only channels assigned to them", async () => {
  const { response } = await invoke({ role: "viewer", method: "GET", assignedTo: ["another-user"] });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.items.length, 0);
});
test("assigned channel editor can see their assigned channel", async () => {
  const { response } = await invoke({ role: "editor", method: "GET", assignedTo: ["user-1"] });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.items.length, 1);
});
test("unassigned channels remain visible to workspace members for backwards compatibility", async () => {
  const { response } = await invoke({ role: "viewer", method: "GET" });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.items.length, 1);
});
