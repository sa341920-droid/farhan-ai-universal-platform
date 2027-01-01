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
      return membership && (!requestedId || requestedId === membership.id) ? membership : null;
    }}; }};
  }}};
  const headers = new Headers();
  if (requestedId) headers.set("X-Workspace-Id", requestedId);
  const request = new Request("https://platform.example/api/v2/products", { headers });
  return { request, env, calls };
}

test("member can resolve an active workspace they belong to", async () => {
  const c = context("user-a", { id: "workspace-a", name: "A", role: "owner" }, "workspace-a");
  const result = await requireWorkspace(c.request, c.env, { id: "user-a" });
  assert.equal(result.workspaceId, "workspace-a");
  assert.equal(result.workspaceRole, "owner");
});

test("a user cannot resolve another workspace by guessing its id", async () => {
  const c = context("user-a", null, "workspace-b");
  const result = await requireWorkspace(c.request, c.env, { id: "user-a" });
  assert.equal(result.response.status, 403);
});

test("workspace viewer is read-only", () => {
  const denied = requireWorkspaceWrite({ workspaceRole: "viewer" });
  assert.equal(denied.status, 403);
});

test("workspace editor and owner may write", () => {
  assert.equal(requireWorkspaceWrite({ workspaceRole: "editor" }), null);
  assert.equal(requireWorkspaceWrite({ workspaceRole: "owner" }), null);
});
