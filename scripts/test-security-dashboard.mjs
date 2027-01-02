import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const page=await readFile(new URL("../public/security-dashboard.html",import.meta.url),"utf8");
const audit=await readFile(new URL("../functions/api/v2/audit-log.js",import.meta.url),"utf8");
const migration=await readFile(new URL("../migrations/0166_security_dashboard.sql",import.meta.url),"utf8");
test("security dashboard reads system health, sessions and audit events",()=>{assert.match(page,/api\/v2\/system-health/);assert.match(page,/api\/v2\/login-session-manager/);assert.match(page,/api\/v2\/audit-log/);assert.match(page,/X-Workspace-Id/);});
test("audit log permission guard uses workspace role",()=>{assert.match(audit,/includes\(w\.workspaceRole\)/);assert.doesNotMatch(audit,/includes\(w\.role\)/);});
test("dashboard does not claim intrusion detection",()=>{assert.match(page,/not intrusion detection|intrusion detection, malware scan/i);assert.match(migration,/No intrusion detection or malware scanning claim/);});
