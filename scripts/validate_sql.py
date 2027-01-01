from pathlib import Path
import sqlite3
import sys

root = Path(__file__).resolve().parents[1]
migration = (root / "migrations/0001_initial.sql").read_text(encoding="utf-8")
schema = (root / "schema.sql").read_text(encoding="utf-8")

def tables(db):
    return {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}

def columns(db, table):
    return {row[1] for row in db.execute(f'PRAGMA table_info("{table}")')}

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys=ON")
try:
    db.executescript(migration)
    first = tables(db)
    db.executescript(migration)
    second = tables(db)
    if first != second:
        raise RuntimeError("Migration is not idempotent on a clean SQLite database")
    required = {"conversations", "messages", "memory_items", "tasks", "customers", "orders", "ledger", "diagnostic_events", "automation_jobs", "audit_log"}
    missing = required - second
    if missing:
        raise RuntimeError("Migration missing tables: " + ", ".join(sorted(missing)))
    if "verified" not in columns(db, "ledger"):
        raise RuntimeError("ledger.verified column missing")
    print(f"PASS  migration applies twice; {len(second)} tables created; required columns present")
finally:
    db.close()

legacy = sqlite3.connect(":memory:")
legacy.execute("PRAGMA foreign_keys=ON")
try:
    legacy.executescript(schema)
    legacy_tables = tables(legacy)
    legacy_mem = columns(legacy, "memory_items") if "memory_items" in legacy_tables else set()
    current = sqlite3.connect(":memory:")
    current.executescript(migration)
    current_mem = columns(current, "memory_items")
    if legacy_mem != current_mem:
        print("WARNING: root schema.sql and migration use different memory_items columns:")
        print("  schema.sql:", ", ".join(sorted(legacy_mem)))
        print("  migration:", ", ".join(sorted(current_mem)))
    if "earnings_ledger" in legacy_tables and "ledger" in tables(current):
        print("WARNING: schema.sql uses earnings_ledger while migration uses ledger; reconcile against production D1 before migration.")
    current.close()
finally:
    legacy.close()

print("NOTE  SQLite clean-database checks do not establish compatibility with live Cloudflare D1 or preserve/verify production records.")
