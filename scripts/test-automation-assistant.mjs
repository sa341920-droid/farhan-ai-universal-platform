import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const page=await readFile(new URL("../public/automation-assistant.html",import.meta.url),"utf8");
const workflowApi=await readFile(new URL("../functions/api/v2/workflow-builder.js",import.meta.url),"utf8");
const migration=await readFile(new URL("../migrations/0178_automation_assistant.sql",import.meta.url),"utf8");
test("assistant previews and saves workflow definitions through validated API",()=>{assert.match(page,/JSON\.stringify\(current,null,2\)/);assert.match(page,/api\/v2\/workflow-builder/);assert.match(workflowApi,/validateSteps/);});
test("assistant uses only selectable allowlisted actions",()=>{for(const action of ["create_task","send_notification","create_social_draft","create_approval","update_record"])assert.ok(page.includes(action));assert.match(workflowApi,/actions\.has\(s\.action\)/);});
test("automatic runner limitation is explicit",()=>{assert.match(page,/automatic action execution aur background runner abhi connected nahi/);assert.match(migration,/no AI intent inference or automatic runner claimed/);});
