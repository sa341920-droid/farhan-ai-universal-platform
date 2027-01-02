import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const html=await readFile(new URL("../public/index.html",import.meta.url),"utf8");
const app=await readFile(new URL("../public/app.js",import.meta.url),"utf8");
test("retry and failure manager is accessible in navigation",()=>assert.match(html,/data-view="retries"/));
test("retry page lists failures and records new failures",()=>{assert.match(app,/api\("v2\/retry-manager"\)/);assert.match(app,/action:"record_failure"/);});
test("retry page queues retry with explicit dispatcher limitation",()=>{assert.match(app,/action:"schedule_retry"/);assert.match(app,/Execution dispatcher abhi configure nahi/);});
test("retry UI escapes returned values",()=>assert.match(app,/esc\(x\.error_message/));
