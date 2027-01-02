import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost} from "../functions/api/v2/sales-leads.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",assignee=true,payload={contactName:"Buyer A",email:"buyer@example.test",estimatedValue:5000,currency:"PKR"}}={}){
 const token="sales-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_workspace_members WHERE user_id=?"))return assignee?{user_id:"u2"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/sales-leads",{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=sales-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await onRequestPost({request,env}),writes};
}
test("manager can create a sales lead",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_sales_leads/)});
test("viewer cannot create sales leads",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("negative estimated value is rejected",async()=>{const{response,writes}=await invoke({payload:{contactName:"Buyer",estimatedValue:-1}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("assignee must be an active workspace member",async()=>{const{response,writes}=await invoke({assignee:false,payload:{contactName:"Buyer",assignedTo:"u2"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
