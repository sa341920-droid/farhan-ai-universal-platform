import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet} from "../functions/api/v2/user-dashboard.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="owner",authenticated=true}={}){
 const token="user-dashboard-test",tokenHash=await hash(token),queries=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return authenticated&&args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("v2_workspace_emergency_stops"))return{enabled:0};
   if(sql.includes("v2_workspace_role_permissions"))return null;
   if(sql.includes("FROM v2_products"))return{count:4};
   if(sql.includes("FROM v2_customers"))return{count:6};
   if(sql.includes("FROM v2_orders"))return{count:3,total_value:15000,receivables:5000};
   if(sql.includes("FROM v2_ledger_entries"))return{verified_income:12000,verified_expense:3000,unverified_entries:2};
   throw new Error("Unexpected query "+sql);
  },
  async all(){queries.push(sql);return{results:[{id:"o1",order_number:"ORD-1",status:"draft",total:5000,paid:1000}]};}
 }}}}}};
 const request=new Request("https://app.example/api/v2/user-dashboard",{headers:{cookie:"farhan_v2_session=user-dashboard-test","X-Workspace-Id":"w1"}});
 return{response:await onRequestGet({request,env}),queries};
}
test("owner receives workspace dashboard metrics",async()=>{const{response}=await invoke();const d=await response.json();assert.equal(response.status,200);assert.equal(d.metrics.products,4);assert.equal(d.metrics.customers,6);assert.equal(d.metrics.verified_net,9000);assert.equal(d.metrics.receivables,5000);});
test("viewer receives read-only dashboard",async()=>{const{response}=await invoke({role:"viewer"});assert.equal(response.status,200);});
test("unauthenticated dashboard request is rejected",async()=>{const{response}=await invoke({authenticated:false});assert.equal(response.status,401);});
test("dashboard exposes recent orders",async()=>{const{response}=await invoke();const d=await response.json();assert.equal(d.recent_orders[0].order_number,"ORD-1");});
