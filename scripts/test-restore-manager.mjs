import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../../../functions/_v2/shared.js";
import {onRequestPost} from "../../../functions/api/v2/backup/restore-preview.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const TABLES=["v2_products","v2_customers","v2_orders","v2_order_items","v2_inventory_movements","v2_ledger_entries","v2_social_drafts","v2_approvals"];
function backup(workspaceId="w1"){const tables={};for(const t of TABLES)tables[t]=[];tables.v2_products=[{id:"p1",workspace_id:workspaceId}];return{format:"farhan-ai-v2-workspace-export",version:2,workspace:{id:workspaceId},tables}}
async function invoke({role="owner",authenticated=true,data=backup(),raw,contentLength}={}){
 const token="restore-preview-test",tokenHash=await hash(token);
 const env={DB:{prepare(sql){return{bind(...args){return{async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return authenticated&&args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};return null}}}}}}};
 const headers={cookie:"farhan_v2_session=restore-preview-test","X-Workspace-Id":"w1","content-type":"application/json"};if(contentLength!==undefined)headers["content-length"]=String(contentLength);
 const request=new Request("https://app.example/api/v2/backup/restore-preview",{method:"POST",headers,body:raw??JSON.stringify(data)});
 return onRequestPost({request,env});
}
test("owner can validate matching backup without writes",async()=>{const response=await invoke();const d=await response.json();assert.equal(response.status,200);assert.equal(d.mode,"validation_only");assert.equal(d.writes_performed,0);assert.equal(d.total_rows,1);assert.equal(d.counts.v2_products,1)});
test("admin can validate backups",async()=>{const response=await invoke({role:"admin"});assert.equal(response.status,200)});
test("manager and viewer cannot validate restore",async()=>{for(const role of ["manager","viewer"]){const response=await invoke({role});assert.equal(response.status,403)}});
test("unauthenticated request is rejected",async()=>{const response=await invoke({authenticated:false});assert.equal(response.status,401)});
test("cross-workspace backup is rejected",async()=>{const response=await invoke({data:backup("w2")});assert.equal(response.status,409)});
test("unknown format and missing tables are rejected",async()=>{const bad=backup();bad.version=99;assert.equal((await invoke({data:bad})).status,400);const missing=backup();delete missing.tables.v2_orders;assert.equal((await invoke({data:missing})).status,400)});
test("duplicate IDs and row workspace mismatch are rejected",async()=>{const dup=backup();dup.tables.v2_products.push({id:"p1",workspace_id:"w1"});assert.equal((await invoke({data:dup})).status,400);const wrong=backup();wrong.tables.v2_products[0].workspace_id="w2";assert.equal((await invoke({data:wrong})).status,400)});
test("invalid JSON and oversize payload are rejected",async()=>{assert.equal((await invoke({raw:"{"})).status,400);assert.equal((await invoke({contentLength:6*1024*1024})).status,413)});
