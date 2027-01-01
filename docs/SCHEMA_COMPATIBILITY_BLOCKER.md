# Production D1 schema compatibility gate

Status: **BLOCKED — no Production migration is approved by this repository review.**

## Why this gate exists

The repository has at least two incompatible schema definitions:

| Area | Legacy `schema.sql` | Current migration / summary bootstrap |
|---|---|---|
| `memory_items` | `memory_key`, `memory_value` | `content`, `approved` |
| `customers` | `contact` | `phone`, `email`, `notes` |
| `orders` | `description` | `title`, `payment_status` |
| Ledger | `earnings_ledger` | `ledger` with `entry_type`, `verified` |
| IDs | legacy integer IDs in several tables | text UUID-style IDs |

The current API handlers and summary bootstrap use the newer schema. The current clean-database migration test creates an empty SQLite database, so it cannot detect whether the actual Cloudflare D1 database contains the legacy schema, newer schema, both, or additional data/columns.

A `CREATE TABLE IF NOT EXISTS` statement does not add missing columns to an existing table and does not rename or merge legacy tables. A table-name-only health check is not enough to establish compatibility.

## Required safe procedure

1. Confirm the exact Production D1 database and environment.
2. Create a D1 backup/export and verify it can be read; do not overwrite the only backup.
3. Inspect `sqlite_master`, `PRAGMA table_info` for every table, indexes, foreign keys and row counts.
4. Compare all reads/writes in `functions/api/*.js` and `functions/api/summary.js` against the actual schema.
5. Design a forward-only migration that preserves IDs, relationships, amounts, timestamps and all existing rows. Never drop/replace tables as a shortcut.
6. Apply the migration to a separate copy of Production data and run API regression tests against that copy.
7. Record before/after row counts and verify representative records and financial totals.
8. Only after explicit owner approval, schedule a controlled Production migration with a recovery plan.

## Current safeguards

- The remote migration shortcut was removed from `package.json`.
- `npm test` / GitHub Actions validate migrations only against a clean SQLite database.
- No Production D1 migration, table rewrite, row deletion or data conversion was performed by the GitHub readiness work.
- Do not enter real business data into an unauthenticated old deployment. Configure and test Cloudflare Access in Preview before Production use.

## What remains

A verified schema inventory from the actual Production D1 database is still required. This is deliberately a deployment/data gate, not something that can be safely guessed or completed by changing SQL files in GitHub alone.
