import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { onRequest } from "../functions/_middleware.js";

if (!globalThis.crypto) globalThis.crypto = webcrypto;

const domain = "https://farhan-test.cloudflareaccess.com";
const audience = "test-access-audience";
const pair = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true, ["sign", "verify"]
);
const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
jwk.kid = "test-key-1";
jwk.alg = "RS256";

function b64url(value) {
  return Buffer.from(value).toString("base64url");
}

async function token(email, overrides = {}) {
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT", kid: "test-key-1" }));
  const claims = b64url(JSON.stringify({
    iss: domain,
    aud: audience,
    exp: Math.floor(Date.now() / 1000) + 300,
    nbf: Math.floor(Date.now() / 1000) - 5,
    email,
    ...overrides
  }));
  const signingInput = header + "." + claims;
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(signingInput)
  );
  return signingInput + "." + b64url(new Uint8Array(signature));
}

const originalFetch = globalThis.fetch;
test.before(() => {
  globalThis.fetch = async url => {
    assert.equal(String(url), domain + "/cdn-cgi/access/certs");
    return new Response(JSON.stringify({ keys: [jwk] }), {
      status: 200, headers: { "content-type": "application/json" }
    });
  };
});
test.after(() => { globalThis.fetch = originalFetch; });

function context(path, method, env, assertion, origin) {
  const headers = new Headers();
  if (assertion) headers.set("Cf-Access-Jwt-Assertion", assertion);
  if (origin) headers.set("Origin", origin);
  return {
    request: new Request("https://platform.example" + path, { method, headers }),
    env,
    next: async () => new Response("allowed", { status: 200 })
  };
}
const env = {
  CF_ACCESS_TEAM_DOMAIN: domain,
  CF_ACCESS_AUD: audience,
  ACCESS_OWNER_EMAILS: "owner@example.com",
  ACCESS_STAFF_EMAILS: "staff@example.com"
};

test("fails closed when Cloudflare Access is not configured", async () => {
  const response = await onRequest(context("/api/tasks", "GET", {}));
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "ACCESS_CONTROL_NOT_CONFIGURED");
});

test("rejects protected API requests without an Access assertion", async () => {
  const response = await onRequest(context("/api/tasks", "GET", env));
  assert.equal(response.status, 401);
});

test("permits staff task access after verifying the signed JWT", async () => {
  const assertion = await token("staff@example.com");
  const response = await onRequest(context("/api/tasks", "GET", env, assertion));
  assert.equal(response.status, 200);
});

test("denies staff access to financial ledger", async () => {
  const assertion = await token("staff@example.com");
  const response = await onRequest(context("/api/ledger", "GET", env, assertion));
  assert.equal(response.status, 403);
});

test("permits owner access to financial ledger", async () => {
  const assertion = await token("owner@example.com");
  const response = await onRequest(context("/api/ledger", "GET", env, assertion));
  assert.equal(response.status, 200);
});

test("rejects an unlisted identity", async () => {
  const assertion = await token("outsider@example.com");
  const response = await onRequest(context("/api/tasks", "GET", env, assertion));
  assert.equal(response.status, 403);
});

test("rejects cross-origin writes", async () => {
  const assertion = await token("owner@example.com");
  const response = await onRequest(context("/api/tasks", "POST", env, assertion, "https://evil.example"));
  assert.equal(response.status, 403);
});

test("keeps the health endpoint public for status checks", async () => {
  const response = await onRequest(context("/api/health", "GET", {}));
  assert.equal(response.status, 200);
});
