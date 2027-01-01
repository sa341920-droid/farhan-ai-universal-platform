import { json } from "./_shared.js";

let jwksCache = null;
let jwksCacheDomain = null;
let jwksCachedAt = 0;
const JWKS_TTL_MS = 5 * 60 * 1000;

function decodePart(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  return JSON.parse(atob(padded));
}

function decodeBytes(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const raw = atob(padded);
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

function list(value) {
  return String(value || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
}

async function getJwks(domain, forceRefresh = false) {
  const cacheIsFresh = jwksCache && jwksCacheDomain === domain && Date.now() - jwksCachedAt < JWKS_TTL_MS;
  if (!forceRefresh && cacheIsFresh) return jwksCache;
  const response = await fetch(domain + "/cdn-cgi/access/certs", {
    headers: { accept: "application/json" }
  });
  if (!response.ok) throw new Error("Cloudflare Access certificate endpoint returned HTTP " + response.status);
  const data = await response.json();
  if (!Array.isArray(data.keys) || !data.keys.length) throw new Error("Cloudflare Access returned no signing keys");
  jwksCache = data.keys;
  jwksCacheDomain = domain;
  jwksCachedAt = Date.now();
  return jwksCache;
}

async function verifyAccessToken(token, domain, audience) {
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some(part => !part)) throw new Error("Malformed Access JWT");
  const header = decodePart(parts[0]);
  const claims = decodePart(parts[1]);
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) throw new Error("Unsupported Access JWT signing algorithm");
  if (claims.iss !== domain) throw new Error("Access JWT issuer mismatch");
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(audience)) throw new Error("Access JWT audience mismatch");
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(claims.exp) || claims.exp <= now) throw new Error("Access JWT has expired");
  if (!Number.isFinite(claims.nbf) || claims.nbf > now + 60) throw new Error("Access JWT is not active yet or has no valid not-before claim");
  if (typeof claims.email !== "string" || !claims.email.includes("@")) throw new Error("Access JWT has no valid email claim");

  let keys = await getJwks(domain);
  let jwk = keys.find(key => key.kid === header.kid);
  // Cloudflare may rotate signing keys before the five-minute cache expires.
  if (!jwk) {
    keys = await getJwks(domain, true);
    jwk = keys.find(key => key.kid === header.kid);
  }
  if (!jwk || jwk.kty !== "RSA" || (jwk.use && jwk.use !== "sig")) throw new Error("Access JWT signing key was not found or is not an RSA signing key");
  const publicKey = await crypto.subtle.importKey(
    "jwk", jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false, ["verify"]
  );
  const signed = new TextEncoder().encode(parts[0] + "." + parts[1]);
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5", publicKey, decodeBytes(parts[2]), signed
  );
  if (!valid) throw new Error("Access JWT signature is invalid");
  return claims;
}

function roleFor(email, env) {
  const normalized = email.toLowerCase();
  if (list(env.ACCESS_OWNER_EMAILS).includes(normalized)) return "owner";
  if (list(env.ACCESS_STAFF_EMAILS).includes(normalized)) return "staff";
  return null;
}

function allowed(role, pathname, method) {
  if (role === "owner") return true;
  if (role !== "staff") return false;
  if (pathname === "/api/summary" || pathname === "/api/ledger" || pathname === "/api/memory") return false;
  if (pathname === "/api/chat" || pathname === "/api/diagnostics") return method === "GET" || method === "POST";
  if (pathname === "/api/tasks") return ["GET", "POST", "PATCH"].includes(method);
  if (pathname === "/api/customers" || pathname === "/api/orders") return ["GET", "POST"].includes(method);
  return false;
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/") || url.pathname === "/api/health" || request.method === "OPTIONS") {
    return context.next();
  }

  const domainValue = String(env.CF_ACCESS_TEAM_DOMAIN || "").trim().replace(/\/$/, "");
  const audience = String(env.CF_ACCESS_AUD || "").trim();
  const owners = list(env.ACCESS_OWNER_EMAILS);
  if (!domainValue || !audience || !owners.length) {
    return json({
      error: "API access is locked. Configure Cloudflare Access and the owner email allowlist before using business APIs.",
      code: "ACCESS_CONTROL_NOT_CONFIGURED"
    }, 503);
  }

  let domain;
  try {
    domain = new URL(domainValue);
    if (domain.protocol !== "https:" || domain.username || domain.password || domain.pathname !== "/" || domain.search || domain.hash) {
      throw new Error("A plain HTTPS Cloudflare Access team origin is required");
    }
  } catch {
    return json({ error: "Cloudflare Access team domain configuration is invalid." }, 503);
  }

  const assertion = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!assertion) return json({ error: "Cloudflare Access authentication is required." }, 401);

  let claims;
  try {
    claims = await verifyAccessToken(assertion, domain.origin, audience);
  } catch (error) {
    return json({ error: "Cloudflare Access token verification failed.", detail: String(error?.message || error) }, 401);
  }

  const role = roleFor(claims.email, env);
  if (!role) return json({ error: "This account is not on the FARHAN AI owner/staff allowlist." }, 403);
  if (!allowed(role, url.pathname, request.method)) {
    return json({ error: "Your FARHAN AI role is not permitted to perform this action." }, 403);
  }

  if (!["GET", "HEAD"].includes(request.method)) {
    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) return json({ error: "Cross-origin API requests are not allowed." }, 403);
  }

  return context.next();
}
