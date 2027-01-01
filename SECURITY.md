# Security and operational safety

## Cloudflare Access is required for business APIs
All `/api/*` routes except the minimal `/api/health` check are locked unless the Pages Function environment has all of these values:
- `CF_ACCESS_TEAM_DOMAIN`: HTTPS team domain, e.g. `https://example.cloudflareaccess.com`.
- `CF_ACCESS_AUD`: the exact Audience (AUD) tag from the Cloudflare Access self-hosted application.
- `ACCESS_OWNER_EMAILS`: comma-separated owner email allowlist (at least one owner).
- `ACCESS_STAFF_EMAILS`: optional comma-separated staff email allowlist.

Create a Cloudflare Access self-hosted application for the Pages hostname and an allow policy for the intended users. Set these values as Pages environment variables, then deploy. Cloudflare Access must send the `Cf-Access-Jwt-Assertion` header. The Pages middleware validates the RS256 signature against Cloudflare's published Access keys, issuer, audience and expiry.

Role rules:
- Owner: all existing API routes and methods.
- Staff: chat, diagnostics, task CRUD/status, customer and order read/create.
- Staff cannot read financial summary/ledger or access persistent memory.
- Unknown users and unconfigured access fail closed.

The public health endpoint is intentionally unauthenticated and exposes only service/configuration status, never records or secrets. Do not create a broad Access bypass for other API paths.

## Other security rules
- Never commit API keys, passwords, OTPs, private tokens or payment credentials.
- Store provider keys as Cloudflare encrypted secrets.
- Bind D1 as `DB`; bind Workers AI as `AI`.
- Sensitive actions (payments, refunds, social publishing, destructive repairs, staff role changes) must require authenticated owner approval.
- Back up D1 and test restoration regularly.
- Use HTTPS, rate limits, request validation, audit logs and least privilege.
- Diagnostics are read-only. The app does not run arbitrary shell commands or self-modify production code.
- No payment is marked received until a trusted payment provider or owner verifies it.
- No income, uptime, security or AI availability is guaranteed.

## Important deployment note
Until Cloudflare Access is configured and this middleware is deployed, the old production deployment may still expose unauthenticated API routes. Do not enter real customer, staff or financial data into that old deployment.
