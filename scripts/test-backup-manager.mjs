import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet} from "../functions/api/v2/backup/export.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({authenticated=true}={}){
 const token="backup-test",tokenHash=await hash(token),queries=[];
 const env={DB:{prepare(sql){queries.push(sql);return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return authenticated&&args[0]===tokenHash?{id:"u1",email:"owner@example.test",display_name:"Owner"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role:"owner"};
   return null;
  },
  async all(){return{results:[{id:"record1",workspace_id:"w1"}]}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/backup/export",{headers:{cookie:"farhan_v2_session=backup-test","X-Workspace-Id":"w1"}});
 return{response:await onRequestGet({request,env}),queries};
}
test("workspace backup exports the supported workspace tables as JSON",async()=>{const{response,queries}=await invoke();const d=await response.json();assert.equal(response.status,200);assert.equal(d.format,"farhan-ai-v2-workspace-export");assert.equal(d.version,2);assert.equal(d.workspace.id,"w1");assert.deepEqual(Object.keys(d.tables),["v2_products","v2_customers","v2_orders","v2_order_items","v2_inventory_movements","v2_ledger_entries","v2_social_drafts","v2_approvals"]);assert.equal(d.tables.v2_products[0].workspace_id,"w1");assert.equal(queries.length,10);assert.match(response.headers.get("content-disposition"),/attachment/);assert.equal(response.headers.get("cache-control"),"no-store")});
test("workspace backup rejects unauthenticated requests",async()=>{const{response,queries}=await invoke({authenticated:false});assert.equal(response.status,401);assert.equal(queries.length,1)});
