import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const page=await readFile(new URL("../public/quotation-manager.html",import.meta.url),"utf8");
const api=await readFile(new URL("../functions/api/v2/proposals.js",import.meta.url),"utf8");
const migration=await readFile(new URL("../migrations/0184_quotation_manager.sql",import.meta.url),"utf8");
test("quotation manager uses existing proposals API and workspace header",()=>{assert.match(page,/api\/v2\/proposals/);assert.match(page,/X-Workspace-Id/);assert.match(api,/requireWorkspace/);});
test("quotation workflow supports line items and state transitions",()=>{assert.match(api,/function calc\(items\)/);assert.match(api,/draft:\["sent"\]/);assert.match(api,/accepted/);assert.match(page,/data-status="accepted"/);});
test("outbound delivery is not falsely claimed",()=>{assert.match(page,/email\/WhatsApp delivery automatically nahi hoti/);assert.match(migration,/no email\/WhatsApp delivery claimed/);});
