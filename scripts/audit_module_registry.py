from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
files = sorted((ROOT / "migrations").glob("[0-9][0-9][0-9][0-9]_*.sql"))
registry_source = (ROOT / "migrations/0003_multitenant_channels.sql").read_text(encoding="utf-8")
seed_pattern = re.compile(
    r"INSERT\s+OR\s+IGNORE\s+INTO\s+v2_module_registry\s*"
    r"\(\s*module_key\s*,\s*module_name\s*,\s*module_group\s*,\s*purpose\s*\)\s*"
    r"VALUES\s*\(\s*'([^']+)'\s*,\s*'([^']+)'",
    re.IGNORECASE,
)
modules = {}
for key, name in seed_pattern.findall(registry_source):
    if key in modules:
        raise SystemExit(f"FAIL duplicate module key in seed registry: {key}")
    modules[key] = {"name": name, "status": "PLANNED"}

if len(modules) != 200:
    raise SystemExit(f"FAIL expected 200 seeded modules, found {len(modules)}")

# Capture through the module_key WHERE clause, not the first semicolon:
# test_evidence strings legitimately contain semicolons.
update_pattern = re.compile(
    r"UPDATE\s+v2_module_registry\b([\s\S]*?)\bWHERE\s+module_key\b([\s\S]*?);",
    re.IGNORECASE,
)
status_pattern = re.compile(r"\bstatus\s*=\s*'([^']+)'", re.IGNORECASE)
for path in files:
    source = path.read_text(encoding="utf-8")
    for set_part, where_part in update_pattern.findall(source):
        status_match = status_pattern.search(set_part)
        if not status_match:
            continue
        status = status_match.group(1).upper()
        keys = re.findall(r"'([^']+)'", where_part)
        for key in keys:
            if key in modules:
                modules[key]["status"] = status

allowed = {"PLANNED", "IN PROGRESS", "IMPLEMENTED", "TESTED", "BLOCKED", "FAILED"}
invalid = sorted({item["status"] for item in modules.values()} - allowed)
if invalid:
    raise SystemExit("FAIL unknown module statuses: " + ", ".join(invalid))

required_implemented = {"customer_database", "appointment_scheduler", "global_search", "system_health_dashboard"}
missing_implemented = sorted(key for key in required_implemented if modules.get(key, {}).get("status") != "IMPLEMENTED")
if missing_implemented:
    raise SystemExit("FAIL expected implemented module evidence for: " + ", ".join(missing_implemented))

counts = {status: sum(1 for item in modules.values() if item["status"] == status) for status in sorted(allowed)}
print("FARHAN AI MODULE REGISTRY AUDIT")
print(f"Total registered modules: {len(modules)}")
for status in ("TESTED", "IMPLEMENTED", "IN PROGRESS", "PLANNED", "BLOCKED", "FAILED"):
    print(f"{status}: {counts[status]}")
print(f"Remaining not implemented: {counts['PLANNED'] + counts['IN PROGRESS'] + counts['BLOCKED'] + counts['FAILED']}")
print(f"Migration files scanned: {len(files)}")
print("BACKLOG MODULES:")
for key, item in sorted(modules.items()):
    if item["status"] in {"PLANNED", "IN PROGRESS", "BLOCKED", "FAILED"}:
        print(f"{key} — {item['name']} [{item['status']}]")

