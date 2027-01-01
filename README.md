# FARHAN AI — Universal AI Automation & Online Services Platform

A free-first Cloudflare Pages + Functions + D1 application foundation for a multilingual AI workspace, business operations, diagnostics, automation and integrations.

## Current implementation

- Responsive dashboard with English, Urdu and Roman Urdu language choices.
- AI provider routing for Cloudflare Workers AI, Gemini, DeepSeek and OpenAI when their bindings/secrets are configured.
- D1-backed API foundations for conversations, memory, tasks, customers, orders, ledger, diagnostics, audit events and automation schedules.
- Health, summary, task, customer, order, ledger, memory, diagnostics and chat API routes. Health and dashboard summary perform read-only schema checks; they never create or alter Production tables.
- Cloudflare Access JWT authentication middleware with owner/staff route restrictions (see `SECURITY.md`).
- GitHub Actions checks for JavaScript syntax, package/configuration, clean SQLite migration execution and Access middleware security tests.

## Important scope and integration limits

This repository is an application foundation, not a claim that every feature in the wider FARHAN AI plan is already implemented or connected. The current dashboard/API does not yet constitute a complete ERP/POS, social media publishing suite, mobile APK, Windows EXE, or fully automated agent platform.

Social networks, WhatsApp Business, payment gateways, email, external AI providers and other services require their own official API access, OAuth approvals, secrets and sometimes paid plans. A catalog entry or provider key being present does not prove a live integration works. Live inference and external account actions must be tested separately.

## Critical: database migration is blocked pending compatibility audit

**Do not apply `migrations/0001_initial.sql` to the existing Production D1 database yet.**

The repository contains different schema generations:
- `schema.sql` uses legacy-style columns such as `memory_items.memory_key/memory_value`, `customers.contact`, `orders.description`, and table `earnings_ledger`.
- `migrations/0001_initial.sql` and the summary bootstrap expect a different model, including `memory_items.content`, `customers.phone/email`, `orders.title`, and table `ledger`.

The clean SQLite CI test proves that the migration runs on an empty database. It does **not** prove compatibility with the existing Cloudflare D1 database or protect existing rows. `CREATE TABLE IF NOT EXISTS` does not convert an existing table's columns. A health check that only checks table names is not a complete schema compatibility check.

Before any Production migration:
1. Take and verify a D1 backup/export.
2. Inspect the actual Production table definitions and row counts.
3. Compare every API query and insert against those actual definitions.
4. Design a forward-only, data-preserving migration for the exact live schema.
5. Test the migration and application against a separate copy of the database.
6. Only proceed after the backup, compatibility test and rollback/recovery plan are confirmed.

The unsafe remote-migration shortcut has intentionally been removed from `package.json`. Local migration checks remain available.

## Cloudflare Pages setup

1. Connect the repository to a Cloudflare **Pages** project.
2. Framework preset: **None**; build command blank; output directory `public`.
3. Configure the existing D1 database binding as `DB` and Workers AI binding as `AI`, if used.
4. Configure Cloudflare Access for the Pages hostname and the environment variables described in `docs/ACCESS_CONTROL_IMPLEMENTATION.md`.
5. Do not expose business APIs or enter real customer/staff/financial data until Access owner/staff login and role restrictions have been tested in Preview.
6. Do not run a Production D1 migration until the compatibility audit above is complete.
7. Optional provider keys (`GEMINI_API_KEY`, `DEEPSEEK_API_KEY`, `OPENAI_API_KEY`) must be stored as encrypted Cloudflare secrets, never committed to Git.

## Local development and validation

- Install Node.js 22+, Python 3 and Wrangler from their official sources.
- Install dependencies with `npm install`.
- Run `npm test` for source, clean-SQLite and Access middleware checks.
- Run `npm run dev` for a local Pages preview (configure local D1/AI bindings as needed).

## Deployment mode

This project is **Cloudflare Pages with Pages Functions**, not a standalone Worker. Use the Pages Git integration or `wrangler pages deploy public` only after the relevant Preview checks and approvals. Do not use `npx wrangler deploy` for this project.

## Security and operations

Read `SECURITY.md` and `docs/SCHEMA_COMPATIBILITY_BLOCKER.md`. Never commit API keys, passwords, OTPs, private tokens or payment credentials. Sensitive actions such as payments, refunds, social publishing, destructive repairs and role changes must require authenticated owner approval.
