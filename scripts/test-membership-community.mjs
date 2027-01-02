import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as createPlan} from "../functions/api/v2/membership-plans.js";
import {onRequestPost as addMember} from "../functions/api/v2/community-memberships.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",plan=true,customer=true,mode="plan",payload={name:"Gold",price:1000,currency:"PKR",billingPeriod:"monthly",benefits:["Private group","Monthly Q&A"]}}={}){
 const token="membership-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_membership_plans WHERE id=?"))return plan?{id:"p1",status:"active"}:null;
   if(sql.includes("FROM v2_customers WHERE id=?"))return customer?{id:"c1"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/"+(mode==="plan"?"membership-plans":"community-memberships"),{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=membership-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await(mode==="plan"?createPlan:addMember)({request,env}),writes};
}
test("manager can create membership plan",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_membership_plans/)});
test("viewer cannot create membership plan",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("manager can add community member",async()=>{const{response,writes}=await invoke({mode:"member",payload:{planId:"p1",memberName:"Member A",email:"member@example.test",startDate:"2027-02-01",endDate:"2027-03-01"}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_community_memberships/)});
test("plan from another workspace is rejected",async()=>{const{response,writes}=await invoke({mode:"member",plan:false,payload:{planId:"p1",memberName:"Member",startDate:"2027-02-01"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("invalid membership date is rejected",async()=>{const{response,writes}=await invoke({mode:"member",payload:{planId:"p1",memberName:"Member",startDate:"2027-02-31"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
