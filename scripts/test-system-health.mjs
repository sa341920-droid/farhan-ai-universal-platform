import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet} from "../functions/api/v2/system-health.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({missingTable=""}={}){
 const token="health-test",tokenHash=await hash(token),queries=[];
 const env={DB:{prepare(sql){queries.push(sql);return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role:"owner"};
   if(sql.includes("FROM "+missingTable+" "))throw Error("table missing");
   return{total:sql.includes("v2_customers")?3:sql.includes("v2_products")?4:0};
  }
 }}}}}};
 const request=new Request("https://app.example/api/v2/system-health",{headers:{cookie:"farhan_v2_session=health-test","X-Workspace-Id":"w1"}});
 return{response:await onRequestGet({request,env}),queries};
}
test("system health returns healthy status when workspace tables respond",async()=>{const{response,queries}=await invoke();const d=await response.json();assert.equal(response.status,200);assert.equal(d.overall,"healthy");assert.equal(d.checks.length,5);assert.equal(queries.length,7)});
test("missing table is reported as degraded without exposing database error",async()=>{const{response}=await invoke({missingTable:"v2_appointments"});const d=await response.json();assert.equal(response.status,200);assert.equal(d.overall,"degraded");assert.equal(d.checks.find(x=>x.key==="appointments").status,"unavailable")});
