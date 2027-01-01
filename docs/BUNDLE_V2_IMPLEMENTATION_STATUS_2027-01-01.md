# Bundle integration — isolated v2 foundation

Date: 2027-01-01  
Branch: `bundle-integration-2027-01-01`

## Work completed in this branch
The executable safe-merge candidate was found in the existing Library archive `FARHAN_AI_UNIVERSAL_PLATFORM_SAFE_MERGE_CANDIDATE.zip` (3,409,295 bytes). The 5.73 MB all-in-one master bundle remains the requirements/documentation source; it is not executable application source.

This branch adds an isolated v2 API namespace without replacing existing root routes or legacy tables:
- `migrations/0002_v2_workspace_foundation.sql`: additive v2 users, sessions, login throttling, products, customers, orders/order items, inventory movements, ledger entries, social drafts, approvals and audit tables.
- `functions/_v2/shared.js`: password hashing, opaque hashed sessions, cookie helpers, authentication and audit helper.
- `functions/api/v2/auth/{setup,login,me,logout}.js`: one-time owner setup, login, session inspection and logout.
- `functions/api/v2/products.js`: authenticated owner-scoped product create/list; `functions/api/v2/products/update.js` adds update.
- `functions/api/v2/social/drafts.js`: authenticated social draft creation/listing only; no external posting.
- `functions/api/v2/approvals.js`: owner-scoped approval queue and owner-only decision endpoint.
- `functions/api/v2/customers.js`, `orders.js`, `orders/status.js`, `inventory/movements.js`, `ledger.js`: customer records, draft orders and status changes, stock movement tracking, and unverified/owner-verifiable ledger entries.
- `functions/api/v2/reports/summary.js`: owner-scoped summary with verified-only financial totals.
- `functions/api/v2/backup/export.js`: authenticated JSON export of owner business records; excludes password hashes and sessions.
- `functions/api/v2/integrations.js`: credential-presence readiness catalogue; secrets are never returned and no connector is marked live.
- `public/v2.html`: separate mobile-friendly preview UI for owner setup/login, products, customers, orders, inventory, ledger, reports, social drafts, approvals, integration readiness and backup export.

## Important boundaries
- Existing production routes, `schema.sql`, root migrations and existing data were not overwritten.
- The v2 migration has NOT been applied to production D1.
- The v2 APIs are separate from the existing UI and legacy API. The existing application has not yet been switched to these routes.
- Set the Cloudflare secret `OWNER_SETUP_KEY` only in the target environment's secret store before using v2 owner setup. Session cookies use high-entropy random tokens stored as hashes; no session secret is required by this v2 implementation. Never put secrets in Git.
- Restore/import is not implemented; the backup feature is export-only and must be tested before relying on it.
- Staff login/role management beyond the initial owner role is not implemented.
- Social publishing, WhatsApp sends, payment gateway processing, native APK/EXE and live provider connections are not implemented by this change. They require provider credentials, OAuth/app approvals, verified webhook/cron setup and real account testing.
- Do not deploy or apply migrations until staging D1 compatibility, route tests, security tests and an owner-approved backup/restore drill pass.

## Verification status
GitHub quality-gate workflow passed on commit `eae9173f227f180380b342c6c10b6b5fa1c345fd` (SQL/schema checks). This is not an end-to-end runtime test: Cloudflare D1 binding, browser flows, session security, backup restore, and provider connections still require staging tests. No production deployment, remote migration, outbound message, social post or payment action was performed.
