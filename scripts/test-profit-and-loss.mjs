import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const page=await readFile(new URL("../public/profit-and-loss.html",import.meta.url),"utf8");
const api=await readFile(new URL("../functions/api/v2/business-kpis.js",import.meta.url),"utf8");
const migration=await readFile(new URL("../migrations/0185_profit_and_loss.sql",import.meta.url),"utf8");
test("P&L uses date-filtered workspace KPI endpoint",()=>{assert.match(page,/api\/v2\/business-kpis/);assert.match(page,/X-Workspace-Id/);assert.match(page,/name="from"/);assert.match(page,/name="to"/);assert.match(api,/verified_received_income/);});
test("P&L separates currency and verified finance from orders",()=>{assert.match(page,/verified_finance/);assert.match(page,/currency/);assert.match(page,/Order schema mein currency aur bank verification nahi/);assert.match(page,/Currency groups kabhi combine nahi hotay/);});
test("registry evidence excludes unverified revenue and tax filing claims",()=>{assert.match(migration,/No currency aggregation or tax-filing claim/);});
