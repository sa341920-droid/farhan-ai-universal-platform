import test from "node:test";
import assert from "node:assert/strict";
import { requireWorkspace, requireWorkspaceWrite } from "../functions/_v2/shared.js";

function context(userId, membership, requestedId = "") {
  const calls = [];
  const env = { DB: { prepare(sql) {
    calls.push(sql);
    return { bind(...args) { return { first: async () => {
      assert.equal(args[0], userId);
      if (requestedId) assert.equal(args[1], requestedId);
      return membership && membership.status === "active" && membership.workspace_status === "active" && (!requestedId || requestedId === membership.id) ? membership : null;
    }}; }};
  }}};
  const headers = new Headers();
  if (requestedId) headers.set("X-Workspace-Id", requestedId);
  const request = new Request("https://platform.example/api/v2/products", { headers });
  return { request, env, calls };
}

test("member can resolve an active workspace they belong to", async () => {
  const c = context("user-a", { id: "workspace-a", name: "A", role: "owner", status: "active", workspace_status: "active" }, "workspace-a");
  const result = await requireWorkspace(c.request, c.env, { id: "user-a" });
  assert.equal(result.workspaceId, "workspace-a");
  assert.equal(result.workspaceRole, "owner");
});

test("revoked workspace membership is denied", async () => {
  const c = context("user-a", { id: "workspace-a", role: "owner", status: "revoked", workspace_status: "active" }, "workspace-a");
  const result = await requireWorkspace(c.request, c.env, { id: "user-a" });
  assert.equal(result.response.status, 403);
});

test("suspended workspace is denied even when membership remains active", async () => {
  const c = context("user-a", { id: "workspace-a", role: "owner", status: "active", workspace_status: "suspended" }, "workspace-a");
  const result = await requireWorkspace(c.request, c.env, { id: "user-a" });
  assert.equal(result.response.status, 403);
});

test("a user cannot resolve another workspace by guessing its id", async () => {
  const c = context("user-a", null, "workspace-b");
  const result = await requireWorkspace(c.request, c.env, { id: "user-a" });
  assert.equal(result.response.status, 403);
});

test("owner, admin, manager and editor may write", () => {
  for (const role of ["owner", "admin", "manager", "editor"]) {
    assert.equal(requireWorkspaceWrite({ workspaceRole: role }), null, role + " should write");
  }
});

test("viewer and unknown roles are denied writes", () => {
  for (const role of ["viewer", "guest", "unknown", "", null]) {
    const denied = requireWorkspaceWrite({ workspaceRole: role });
    assert.equal(denied.status, 403, String(role) + " must be read-only");
  }
});
