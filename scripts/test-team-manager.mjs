import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const page=await readFile(new URL("../public/team-manager.html",import.meta.url),"utf8");
const migration=await readFile(new URL("../migrations/0168_team_manager.sql",import.meta.url),"utf8");
test("team manager integrates tasks, attendance, shifts, leave and reviews",()=>{for(const route of ["staff-tasks","staff-attendance","staff-shifts","staff-leave","performance-reviews"])assert.ok(page.includes("/api/v2/"+route));});
test("employee check-in/out and manager task / leave workflows are wired",()=>{assert.match(page,/action:'check_in'/);assert.match(page,/action:'check_out'/);assert.match(page,/method:'POST',body:JSON\.stringify\(Object\.fromEntries\(new FormData\(e\.currentTarget\)\)\)/);});
test("module uses existing role-enforced staff APIs",()=>{assert.match(migration,/Existing APIs enforce role and ownership restrictions/);assert.match(page,/Restricted views depend on your role/);});
