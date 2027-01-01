# Bundle integration — isolated v2 foundation

Date: 2027-01-01  
Branch: `bundle-integration-2027-01-01`

## Work completed in this branch
The executable safe-merge candidate was found in the existing Library archive `FARHAN_AI_UNIVERSAL_PLATFORM_SAFE_MERGE_CANDIDATE.zip` (3,409,295 bytes). The 5.73 MB all-in-one master bundle remains the requirements/documentation source; it is not executable application source.

This branch adds an isolated v2 API namespace without replacing existing root routes or legacy tables:
- `migrations/0002_v2_workspace_foundation.sql`: v2 users, sessions, login throttling, products, social drafts, approvals and audit tables.
- `functions/_v2/shared.js`: password hashing, opaque hashed sessions, cookie helpers, authentication and audit helper.
- `functions/api/v2/auth/{setup,login,me,logout}.js`: one-time owner setup, login, session inspection and logout.
- `functions/api/v2/products.js`: authenticated owner-scoped product CRUD baseline (create/list).
- `functions/api/v2/social/drafts.js`: authenticated social draft creation/listing only; no external posting.
- `functions/api/v2/approvals.js`: owner-scoped approval queue and owner-only decision endpoint.
- `functions/api/v2/integrations.js`: credential-presence readiness catalogue; secrets are never returned and no connector is marked live.
- `public/v2.html`: separate preview UI for owner setup/login, products, social drafts, approvals and integration readiness.

## Important boundaries
- Existing production routes, `schema.sql`, root migrations and existing data were not overwritten.
- The v2 migration has NOT been applied to production D1.
- The v2 APIs are separate from the existing UI and legacy API. The existing application has not yet been switched to these routes.
- Set the Cloudflare secret `OWNER_SETUP_KEY` only in the target environment's secret store before using v2 owner setup. Session cookies use high-entropy random tokens stored as hashes; no session secret is required by this v2 implementation. Never put secrets in Git.
- Social publishing, WhatsApp sends, payment processing, native APK/EXE and live provider connections are not implemented by this change.
- Do not deploy or apply migrations until staging D1 compatibility, route tests, security tests and an owner-approved backup/restore drill pass.

## Verification status
GitHub branch writes succeeded. Automated Actions and runtime tests must pass before merge. No production deployment, remote migration, outbound message, social post or payment action was performed.
