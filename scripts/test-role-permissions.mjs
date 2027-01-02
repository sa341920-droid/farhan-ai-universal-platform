import test from "node:test";
import assert from "node:assert/strict";
import {requireWorkspacePermission} from "../functions/_v2/shared.js";
import {readFile} from "node:fs/promises";
function envFor(override=null){return{DB:{prepare(sql){assert.match(sql,/v2_workspace_role_permissions/);return{bind(workspace,role,key){assert.equal(workspace,"w1");return{async first(){return override&&override.key===key?{allowed:override.allowed?1:0}:null}}}}}}}}
test("owner always has permission",async()=>{assert.equal(await requireWorkspacePermission(envFor(),"w1","owner","ledger.verify"),null);});
test("manager has default order write permission",async()=>{assert.equal(await requireWorkspacePermission(envFor(),"w1","manager","orders.write"),null);});
test("viewer is denied default write permission",async()=>{const r=await requireWorkspacePermission(envFor(),"w1","viewer","orders.write");assert.equal(r.status,403);});
test("explicit permission override grants viewer write access",async()=>{assert.equal(await requireWorkspacePermission(envFor({key:"orders.write",allowed:true}),"w1","viewer","orders.write"),null);});
test("explicit permission override denies manager write access",async()=>{const r=await requireWorkspacePermission(envFor({key:"orders.write",allowed:false}),"w1","manager","orders.write");assert.equal(r.status,403);});
test("missing migration retains legacy role defaults",async()=>{const env={DB:{prepare(){return{bind(){return{async first(){throw new Error("no such table: v2_workspace_role_permissions")}}}}}}};assert.equal(await requireWorkspacePermission(env,"w1","manager","orders.write"),null);});

test("core products customers orders and ledger APIs enforce granular permissions",async()=>{
 for(const name of ["products","customers","orders","ledger"]){
  const source=await readFile(new URL("../functions/api/v2/"+name+".js",import.meta.url),"utf8");
  assert.match(source,/requireWorkspacePermission/,`${name} API imports granular permission helper`);
  assert.match(source,new RegExp(name+"\\.(read|write|verify)"),`${name} API checks a module permission`);
 }
});
test("customer updates also enforce granular write permission",async()=>{
 const source=await readFile(new URL("../functions/api/v2/customers.js",import.meta.url),"utf8");
 const patch=source.slice(source.indexOf("export async function onRequestPatch"));
 assert.match(patch,/customers\.write/);
});

test("automation and system settings APIs enforce their role permission keys",async()=>{
 const automation=await readFile(new URL("../functions/api/v2/automation-controls.js",import.meta.url),"utf8");
 const retries=await readFile(new URL("../functions/api/v2/retry-manager.js",import.meta.url),"utf8");
 const settings=await readFile(new URL("../functions/api/v2/system-settings.js",import.meta.url),"utf8");
 assert.ok(automation.includes("requireWorkspacePermission")&&automation.includes('"automation.manage"'));
 assert.ok(retries.includes("requireWorkspacePermission")&&retries.includes('"automation.manage"'));
 assert.ok(settings.includes("requireWorkspacePermission")&&settings.includes('"settings.manage"'));
});
