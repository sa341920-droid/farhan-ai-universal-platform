import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const html=await readFile(new URL("../public/index.html",import.meta.url),"utf8");
const app=await readFile(new URL("../public/app.js",import.meta.url),"utf8");
test("role permissions page is in primary navigation",()=>assert.match(html,/data-view="permissions"/));
test("role permissions UI calls the workspace permission API",()=>{assert.match(app,/api\("v2\/role-permissions"\)/);assert.match(app,/permission_key:/);});
test("role permissions UI provides role and permission selection",()=>{assert.match(app,/id="permissionRole"/);assert.match(app,/id="permissionKey"/);assert.match(app,/id="permissionAllowed"/);});
test("role permissions UI escapes server-provided override values",()=>{assert.match(app,/esc\(x\.permission_key\)/);assert.match(app,/esc\(x\.role\)/);});
