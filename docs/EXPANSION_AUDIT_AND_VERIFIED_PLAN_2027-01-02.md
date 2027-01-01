# FARHAN AI Universal Platform — expansion audit and verified phased plan
Date: 2027-01-02
Target: `main` via reviewable branch `expansion-multichannel-phase1-2027-01-02`
Scope: user-provided multi-channel, multi-account, 200-module, multi-tenant SaaS and revenue expansion.

## 1. Repository audit (main at merge commit 01b81e5b12e0c2033490caa982788048012ba7ae)
- Cloudflare Pages + Pages Functions + D1; static app under `public/`, APIs under `functions/api/`.
- Existing legacy APIs and dashboard remain present. Separate v2 owner workspace includes login/setup, products, customers, orders, inventory, ledger, reports, approvals, social drafts, integration readiness and export-only backup.
- Existing v2 records are scoped to `v2_users.id`, not to organizations/workspaces. This is owner-scoped foundation, not multi-tenant SaaS.
- Social module saves drafts only. No OAuth connection, token lifecycle, provider publishing, inbox, analytics or platform webhooks are implemented.
- AI provider routing exists in the legacy chat API only when provider bindings/secrets are configured; it is not a multi-agent marketplace or guaranteed free AI service.
- No production-grade subscriptions, payments, affiliate conversion tracking, sponsor workflow, course LMS, marketplace or agency client portal is present.
- Android APK and Windows EXE packaging are not present.
- The repository contains a nested archived project tree and ZIP alongside the root app. Root project files are the active Pages project; do not replace them with the nested archive without a verified source comparison.
- The repo's README and schema blocker document a mismatch between `schema.sql`, `migrations/0001_initial.sql` and existing data expectations. Clean SQLite migration tests are not proof of live D1 compatibility.

## 2. Safety gates
1. Keep Production D1 untouched. No remote migration or Production deployment in this phase.
2. All new schema is additive under `v2_*`; no legacy tables or rows are rewritten.
3. External account records are not treated as OAuth-connected. Connection status can only be changed by a verified provider callback in a future integration.
4. Do not store provider access tokens in these channel records. Future connectors must use encrypted secret storage and official OAuth scopes.
5. Publishing, ads spend, payments, refunds, client messages and destructive operations require explicit owner/client authorization and audit history.
6. No revenue, reach, conversions or monetization are fabricated; pending/unverified amounts must remain separate from received/verified income.
7. Every phase must pass migration, syntax, authorization, tenant-isolation and workflow tests before status can be raised to TESTED.

## 3. Work added in this branch
- `migrations/0003_multitenant_channels.sql`: additive workspaces, memberships, brands, niche catalog, channel records, per-channel schedules and module status registry.
- 100 user-requested starter niches seeded as editable system records.
- `GET/POST /api/v2/workspaces`: authenticated workspace listing/creation; creator is assigned owner membership.
- `GET/POST/PATCH /api/v2/channels`: membership-checked channel records; workspace-scoped listing and manager-authorized writes; duplicate external account guard.
- `GET/POST /api/v2/niches`: list and add custom niches.
- `public/channels.html`: responsive workspace/channel manager; linked from the existing v2 dashboard.\n- 100 requested niche categories are seeded and can be extended.\n- 200 requested modules are seeded in `v2_module_registry`; module API and `public/modules.html` expose individual statuses and frontend/backend/database/integration/permission fields. Only 10 foundation modules are promoted to IMPLEMENTED; 190 remain PLANNED. No module is marked TESTED. The API refuses manual TESTED status until evidence-backed release automation exists.
- `scripts/validate_sql.py`: validates 0003 is additive/idempotent on clean SQLite after 0001 and 0002.
- Channel creation explicitly leaves provider status `not_connected`; no API credentials or live posting are implied.

## 4. Current feature status
Status vocabulary: PLANNED, IN PROGRESS, IMPLEMENTED, TESTED, BLOCKED, FAILED.
- Existing v2 authentication and owner-scoped ERP foundation: IMPLEMENTED (not end-to-end tested against live Preview here).
- Multi-tenant schema: IMPLEMENTED in code and applied to isolated Preview D1; live API workflow tests remain pending.
- Workspace create/list API: IMPLEMENTED in code; runtime test pending.
- Channel create/list/update API with workspace membership checks: IMPLEMENTED in code; runtime and adversarial tenant-isolation tests pending.
- Starter niche catalog (100 seeded niches) and workspace-scoped custom niche API: IMPLEMENTED in code and schema; authenticated runtime test pending.
- Channel manager UI: IMPLEMENTED in code; browser test pending.
- OAuth account connection, token refresh/revocation, actual publishing, analytics and inbox: BLOCKED pending official provider apps/scopes/credentials and implementation.
- Full 200-module suite, multi-agent orchestration, public SaaS subscriptions/billing, marketplace, agency portal, e-commerce, courses, full financial accounting, restore, Android and Windows packaging: PLANNED / IN PROGRESS by phase; not claimed complete.

## 5. Phased implementation sequence
| Phase | Scope | Exit evidence |
|---|---|---|
| 1 | Core platform, auth, tenants, workspaces, roles, dashboard | owner/staff auth tests, workspace isolation tests, D1 schema validation |
| 2 | AI agents, provider catalog/router, usage quotas | provider contract tests, budget/limit tests, secrets never returned |
| 3 | Multi-channel accounts, brands, niches, schedules | create/list/update, duplicate prevention, membership isolation |
| 4 | Creator Studio and content production | drafts/assets metadata, rights register, content quality workflow |
| 5 | OAuth publishing, approvals, analytics, inbox | provider OAuth test accounts, publish confirmation IDs, webhook verification |
| 6 | CRM, clients, agency services, support | tenant/client isolation, contract/task/invoice workflow tests |
| 7 | SaaS plans, billing, affiliate, sponsorship, marketplace | payment sandbox + signed webhook + idempotency + payout reconciliation |
| 8 | E-commerce, courses and digital products | order/payment/refund and access-entitlement tests |
| 9 | ERP, finance, tax and revenue tracking | ledger reconciliation, verified-only totals, legacy regression |
| 10 | Automation, security, backups and restore | recovery drill, audit coverage, abuse/rate-limit tests |
| 11 | Android, Windows, web and tablet packaging | install/start/update tests on target platforms |
| 12 | Full release and handover | end-to-end test matrix, production backup, owner approval and rollback plan |

## 6. Next execution order
1. Deploy this branch to an isolated Preview environment only.
2. Apply migration 0003 to Preview D1 only after confirming Preview binding points to the isolated database.
3. Run auth, workspace creation, channel CRUD, duplicate-account and cross-workspace denial tests.
4. Add workspace-aware membership/roles to every existing v2 ERP endpoint before exposing multiple tenants.
5. Implement brand CRUD and per-channel schedule management.
6. Expand Creator Studio and publishing through official provider APIs one provider at a time.
7. Continue the remaining phases; do not deploy Production or migrate Production D1 without explicit owner approval.

## 7. Explicit non-claims
This branch does not make every one of the 200 catalog modules functional. It establishes a real multi-tenant/channel foundation and a traceable phased path. A database table, navigation label, credential-presence flag or draft record is not evidence of a live integration or completed workflow.

## 8. ERP workspace isolation phase — implemented 2027-01-02
- Added `migrations/0007_erp_workspace_scope.sql`: additive `workspace_id` columns for products, customers, orders, order items, inventory movements, ledger entries, social drafts and approvals. Existing owner data is backfilled into a separate default workspace per user; no legacy tables or rows are deleted.
- `functions/_v2/shared.js` now resolves an active workspace from the `X-Workspace-Id` header or `workspace_id` query parameter and verifies active membership. If no workspace is selected, the user's first active workspace is used. Viewer memberships are read-only; owner/admin/manager/editor may write.
- ERP products, customers, orders, inventory, ledger, reports, social drafts, approvals and export-only backup APIs now scope reads and writes to the authorized workspace. Order customer/product references are validated inside that workspace.
- New owner setup creates a default workspace and owner membership in the same D1 batch.
- Added `scripts/test-workspace-isolation.mjs` for workspace membership, guessed-ID denial and role checks. Expanded SQL validation to test two separate owners, existing-data backfill and order-item workspace inheritance.
- GitHub Actions quality gate passed on commit `129b41aada36781f61aba82165adb37d70c321d4`; Cloudflare Pages Preview deployment succeeded at `https://c0072d03.farhan-ai-universal-platform.pages.dev`.
- Migration 0007 was applied to isolated Preview D1 only. Preview currently reports 0 users and 0 business rows; all 8 workspace columns and 8 new indexes are present, and there are 0 records missing workspace IDs. Production D1 remains untouched.
- This is an API/schema isolation slice, not full multi-tenant release: browser-based authenticated workflows, staff invitation/membership lifecycle, workspace switcher UI, role matrix across all legacy routes and production release checks remain pending.


## Channel scheduling API slice — 2027-01-02

- Added a dedicated workspace-scoped API for per-channel weekly schedules using the already-existing `v2_channel_schedules` table.
- Access: active workspace members may list; owner/admin/manager may create or update. Cross-workspace channel IDs are rejected.
- Validation: IANA timezone, day-of-week, 24-hour time, duplicate slot detection, and bounded schedule size.
- Every write creates an audit event. The response explicitly states external publishing is disabled.
- Added automated route tests and included them in package validation and CI. The initial test harness syntax error was corrected. GitHub Actions Run #53201969817 passed on commit `2416c17a0cb55729aba16fdef3f9da66c07c89b8`: 41 tests passed, 0 failed. A responsive schedule form/list was then added to `public/channels.html`; GitHub Actions Run #53202139767 passed on that implementation commit, including the inline script syntax check and all 41 route/security tests. No external publishing is enabled.


## Channel and brand editing slice — 2027-01-02

- Channel Manager now offers edit actions for channel metadata and workspace brand details.
- Channel PATCH rejects blank names and handles duplicate external-account conflicts as HTTP 409.
- Added route tests for blank-name rejection and duplicate-account conflict.
- GitHub Actions Run #53202594610 passed on `efa37267f56490d364c4f21831477f80d10f7602`: 43 tests passed, 0 failed; source and inline script syntax checks passed; isolated SQLite migration checks passed.
- No OAuth connection, external publishing or production operation was enabled. Browser E2E is still outstanding.


## Channel portfolio summary slice — 2027-01-02

- Added `GET /api/v2/channel-portfolio?workspaceId=...` with active-member tenant isolation and grouped counts from saved channel records.
- Summary reports total channels, connected/not-connected/pending/error-or-expired counts, platform distribution and saved monetization-status distribution.
- Added a Channel Manager portfolio summary panel. It explicitly labels results as saved channel-record counts; it does not invent provider analytics, audience growth or revenue.
- Added `scripts/test-channel-portfolio.mjs` for member aggregate access and non-member denial; wired it into npm validate/test and GitHub Actions.
- CI for the latest combined UI/API commit is pending; keep portfolio module IN PROGRESS until latest-head Actions passes and browser E2E is added.


## Custom niche lifecycle slice — 2027-01-02

- Added workspace-scoped PATCH and DELETE for user-created niches. System starter niches are immutable.
- Owner/admin/manager authorization is required. Blank names and duplicate names are rejected.
- Deletion is safe: a niche still referenced by a channel returns HTTP 409 and instructs the user to reassign channels first.
- Channel Manager now lists system and workspace custom niches, supports editing/removal of custom niches, and reloads niche options after workspace changes.
- Added `scripts/test-niche-management.mjs` for manager edit, viewer denial, immutable system niches, in-use delete conflict and successful unused delete.
- Added the niche route suite to npm validate/test and GitHub Actions. Latest-head CI Run #53202981085 is pending; do not mark niche lifecycle TESTED until it completes successfully.


- CI initially found a syntax error in the new niche test harness (not in the application API/UI). Corrected the harness in commit `0e37e369555b9457bf4594d1398a7447f9e9f82a`; latest-head CI rerun is pending. The prior failed run is retained as evidence and is not treated as a pass.


## Verification update — 2027-01-02

- Niche lifecycle test harness fix verified by GitHub Actions Run #53203075544 on commit `0e37e369555b9457bf4594d1398a7447f9e9f82a`: 50 tests passed, 0 failed. The test covers manager rename, viewer denial, immutable system niches, safe conflict when a channel uses a niche, and successful removal of an unused custom niche.
- Channel portfolio endpoint/UI verification remains: Run #53202785178 passed on commit `df0558e673918ea20a6a20343669db54a428e807`, 45 tests passed, 0 failed; the portfolio route's workspace-member and non-member isolation tests passed.
- Channel and brand editing slice verified by Run #53202594610: 43 tests passed, 0 failed.
- Browser E2E, provider OAuth, live publishing and actual third-party analytics remain unimplemented/blocked.


## Per-channel team assignment and visibility slice — 2027-01-02

- Added additive migration `0009_channel_assignments.sql` with workspace/channel/user foreign keys, unique channel-user assignment, role CHECK constraint and user lookup index.
- Added `GET/POST/PATCH/DELETE /api/v2/channel-assignments`. Only workspace owner/admin/manager can create, change or remove assignments. Target users must be active members of the same workspace; channel must belong to that workspace. Actions are audited.
- Added channel-specific roles: manager, editor, viewer. Assigned manager/editor can update channel metadata; viewer cannot. OAuth connection status remains protected and cannot be client-forged.
- Channel listing now hides a channel from non-manager workspace members when that channel has explicit assignments for other users. Unassigned channels retain the previous workspace-member visibility for backward compatibility. Workspace owner/admin/manager retain full visibility.
- Added Channel Manager UI to assign active team members, change channel roles and remove assignments.
- Added route tests for assignment lifecycle, workspace isolation, assigned editor/viewer write permissions, and channel list visibility.
- GitHub Actions Run #53203829038 on commit `5319400f396ba37a799b264e2bf6bc244d52f2e5` passed: 60 tests, 0 failures; API syntax checks and clean SQLite migration validation passed.
- Limitations: channel roles currently govern channel metadata and list visibility; they do not yet govern every future Creator Studio asset, comments, messages, publishing or analytics workflow. No OAuth or publishing integration is enabled.


## Channel team role enforcement for schedules — 2027-01-02

- Channel schedules now enforce the existing per-channel assignments: workspace owner/admin/manager can manage every schedule; assigned channel manager/editor can create, update and delete schedules for that channel; assigned viewer is read-only; unassigned workspace members cannot manage a channel that has an explicit assignment.
- Schedule listing for non-workspace-managers includes unassigned channels for backward compatibility and only assigned channels visible to the requesting member. Workspace managers retain portfolio-wide visibility.
- Added schedule deletion with audit history. Existing IANA timezone, weekly slot validation, duplicate-slot checks and cross-workspace channel checks remain.
- External publishing remains disabled; schedules are internal records only.
- GitHub Actions Run #53204329472 passed on commit `19ca43fd5986afee4ea7ad84889f36cbe4aba0d8`: 68 tests passed, 0 failed; API syntax checks and clean SQLite migration validation passed.
- Browser-authenticated end-to-end checks and provider publishing remain outstanding. This slice is tested at automated route/authorization level only.


## Creator Studio channel-level permissions — 2027-01-02

- Creator content list now scopes explicitly assigned channel records to the requesting member; unassigned and channel-less legacy records remain visible for backward compatibility.
- Creator content create/update now requires workspace editor access plus assigned channel manager/editor access whenever a channel is selected. Moving content to another channel rechecks that target channel's permission.
- Content approval submission requires assigned channel manager/editor permission. Approval decisions require workspace owner/admin/manager or the assigned channel manager; an assigned editor cannot approve their own workflow.
- Creator calendar listing is scoped by channel assignments. Queueing and cancelling calendar entries requires the assigned channel manager/editor (or workspace owner/admin/manager). A content record already tied to another channel cannot be scheduled against a different channel.
- External publishing remains disabled. These APIs manage drafts, review decisions and internal calendar entries only.
- Automated evidence: GitHub Actions Run #53205205853 on commit `cbe8c9212ce18c1721bdac4bbe715e75aaa43d8e` passed: 77 tests, 0 failures; v2 API syntax validation and clean SQLite migration validation passed. New creator permission suite covers assigned editor create/submit/schedule, unassigned denial, viewer denial and assigned manager approval.
- Remaining: authenticated browser E2E, OAuth/provider publishing, channel-level permissions for media assets/comments/inbox/analytics, and real external provider confirmation.


## Creator Studio channel-scoped media asset permissions — 2027-01-02

- Added additive migration `0010_creator_asset_channels.sql`: optional `channel_id` foreign key on Creator Studio media metadata and a workspace/channel index. Existing workspace-wide assets remain valid.
- Updated `/api/v2/creator/assets`: channel-scoped asset registration checks that the channel belongs to the same workspace and requires assigned channel manager/editor permission (or workspace manager). Listing filters assets for channels explicitly assigned to other users.
- Updated Creator Studio UI to accept an optional Channel ID and display the associated channel. Asset registration remains metadata-only; no file upload/storage backend is claimed.
- Added six permission tests for assigned editor, unassigned member, viewer, cross-workspace channel rejection, filtered listing and workspace manager legacy registration.
- GitHub Actions Run #53205653967 on commit `dc1af26abe0c0df65b66fd9e5d5887881dd99a96`: **83 tests passed, 0 failed**; source/package validation, v2 API syntax checks and clean SQLite migration validation passed.
- Limitations: no actual media upload/storage, malware scanning, transcoding, CDN delivery, OAuth publishing or authenticated browser E2E. Clean SQLite migration validation is not proof of live D1 compatibility. Production remains untouched.

## Finance and revenue tracking foundation — 2027-01-02

- Added additive migration `0011_financial_transactions.sql` and workspace-scoped `/api/v2/finance/transactions` GET/POST/PATCH routes.
- Added a Finance & Revenue page linked from the v2 workspace dashboard.
- Records include income/expense direction, source, counterparty, channel, gross amount, platform/processing fees, refunds, taxes, net amount, currency, exchange rate, payment status, payout status, transaction date and verification.
- New records default to unverified. Only manager/owner/admin can create or verify financial records; verification requires a reference/evidence code and a received/paid status. Changing payment status clears verification.
- Actual income counts only when verified and received; actual expenses count only when verified and paid. Expected/pending amounts remain separate. Currency totals are grouped by currency and are never added together without conversion.
- Added clean-SQLite migration checks for idempotency, required columns, unverified defaults, workspace isolation and invalid amount/currency rejection. Added the Finance page inline script to syntax validation.
- GitHub Actions Run #179 (commit `0e39b9d18b02d9288c19e0c0d28e88bddcbd11a8`) completed successfully: source/config validation, v2 API syntax validation, SQL migration validation and Access role tests all passed.
- Status: **IN PROGRESS**. The route and migration have not yet had authenticated browser/API end-to-end tests or live Preview D1 migration verification. No real payment provider, bank reconciliation, tax filing, subscription billing or automatic payout integration is enabled. Production remains untouched.


## Finance route regression coverage — 2027-01-02

- Added `scripts/test-finance-transactions.mjs` with route-level checks for income net calculation, expense recording, manager-only writes, workspace/channel isolation, invalid currency and deduction rejection, evidence-backed verification, payment-status verification reset, currency-separated summaries and non-member read denial.
- Registered the finance suite in both `npm run validate` and `npm test`; the registration is present once in each command.
- The test suite has been committed to the existing expansion branch. No production deployment or database migration was run for this test-only change.
- CI evidence for the newest test commit is not yet available in the retrieved GitHub Actions records. Keep this test slice IN PROGRESS until CI executes and passes; do not claim the route tests passed solely because they were added.
