import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const page=await readFile(new URL("../public/pos.html",import.meta.url),"utf8");
const migration=await readFile(new URL("../migrations/0163_pos_workspace.sql",import.meta.url),"utf8");
test("POS loads workspace-scoped products, customers and orders",()=>{assert.match(page,/api\/v2\/products/);assert.match(page,/api\/v2\/customers/);assert.match(page,/api\/v2\/orders/);assert.match(page,/X-Workspace-Id/);});
test("POS builds multi-item cart with totals and draft order",()=>{assert.match(page,/data-add/);assert.match(page,/quantity:x\.quantity/);assert.match(page,/discount:t\.discount/);assert.match(page,/paid:0/);assert.match(page,/Create draft order/);});
test("POS clearly discloses unimplemented payment and stock settlement",()=>{assert.match(page,/payment collection, stock deduction\/reservation/);assert.match(migration,/DRAFT_ORDER_POS/);assert.match(migration,/Does not process payments, decrement\/reserve stock/);});
