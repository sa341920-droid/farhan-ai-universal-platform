import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const app=await readFile(new URL("../public/app.js",import.meta.url),"utf8");
test("overview loads workspace-scoped dashboard API",()=>assert.match(app,/api\("v2\/user-dashboard"\)/));
test("overview distinguishes verified net and operational receivables",()=>{assert.match(app,/Verified net/);assert.match(app,/Receivables/);assert.match(app,/not verified cash/);});
test("overview escapes recent order fields",()=>{assert.match(app,/esc\(o\.order_number\)/);assert.match(app,/esc\(d\.note/);});
