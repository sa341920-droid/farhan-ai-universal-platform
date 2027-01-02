import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const page=await readFile(new URL("../public/pdf-excel-export.html",import.meta.url),"utf8");
const migration=await readFile(new URL("../migrations/0170_pdf_excel_export.sql",import.meta.url),"utf8");
test("export UI reads workspace-scoped business reports",()=>{for(const route of ["orders","products","customers","ledger"])assert.ok(page.includes("/api/v2/"+route));assert.match(page,/X-Workspace-Id/);});
test("CSV escaping and browser PDF print actions exist",()=>{assert.ok(page.includes("replace(/\"/g,'\"\"')"));assert.match(page,/text\/csv;charset=utf-8/);assert.match(page,/window\.print\(\)/);});
test("does not claim native XLSX",()=>{assert.match(page,/not native \.xlsx/i);assert.match(migration,/Native XLSX workbook is not claimed/);});
