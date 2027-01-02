import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const page=await readFile(new URL("../public/data-export-privacy-controls.html",import.meta.url),"utf8");
const exportApi=await readFile(new URL("../functions/api/v2/backup/export.js",import.meta.url),"utf8");
const migration=await readFile(new URL("../migrations/0173_data_export_privacy_controls.sql",import.meta.url),"utf8");
test("privacy page downloads authenticated workspace export",()=>{assert.match(page,/api\/v2\/backup\/export/);assert.match(page,/X-Workspace-Id/);assert.match(exportApi,/requireWorkspace/);});
test("page lists export limitations and session privacy controls",()=>{assert.match(page,/uploaded media/);assert.match(page,/provider secrets/);assert.match(page,/login-session-manager\.html/);assert.match(page,/does not delete|data delete nahi hota/i);});
test("registry scope accurately records partial export coverage",()=>{assert.match(migration,/LIMITED_WORKSPACE_JSON_EXPORT/);assert.match(migration,/no complete account-wide export or deletion workflow claimed/);});
