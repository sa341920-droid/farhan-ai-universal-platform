import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const page=await readFile(new URL("../public/revenue-dashboard.html",import.meta.url),"utf8");
const migration=await readFile(new URL("../migrations/0164_revenue_dashboard.sql",import.meta.url),"utf8");
test("dashboard uses workspace-scoped KPI API and selectable date range",()=>{assert.match(page,/api\/v2\/business-kpis/);assert.match(page,/X-Workspace-Id/);assert.match(page,/name="from"/);assert.match(page,/name="to"/)});
test("dashboard separates recorded orders from verified finance and ad spend",()=>{assert.match(page,/Billed total \(recorded\)/);assert.match(page,/Paid on orders \(recorded\)/);assert.match(page,/verified_finance/);assert.match(page,/ad_spend/);assert.match(page,/leads/);assert.match(page,/Order totals have no currency field/);});
test("registry evidence limits revenue claims",()=>{assert.match(migration,/does not infer currency for orders/i);assert.match(migration,/estimated lead pipeline/);});
