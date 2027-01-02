import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as createCampaign} from "../functions/api/v2/campaign-plans.js";
import {onRequestPost as createTask} from "../functions/api/v2/campaign-tasks.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",campaign=true,assignee=true,mode="campaign",payload={name:"Launch Campaign",budgetLimit:10000,currency:"PKR",channels:["facebook","instagram"]}}={}){
 const token="campaign-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_campaign_plans WHERE id=?"))return campaign?{id:"c1"}:null;
   if(sql.includes("FROM v2_workspace_members WHERE user_id=?"))return assignee?{user_id:"u2"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/"+(mode==="campaign"?"campaign-plans":"campaign-tasks"),{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=campaign-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await(mode==="campaign"?createCampaign:createTask)({request,env}),writes};
}
test("manager can create a campaign plan",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_campaign_plans/)});
test("viewer cannot create campaign plans",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("campaign end date cannot precede start date",async()=>{const{response,writes}=await invoke({payload:{name:"Bad",startDate:"2027-02-02",endDate:"2027-02-01",budgetLimit:0}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("manager can create a campaign task",async()=>{const{response,writes}=await invoke({mode:"task",payload:{campaignId:"c1",title:"Prepare launch post",assignedTo:"u2"}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_campaign_tasks/)});
test("campaign from another workspace is rejected",async()=>{const{response,writes}=await invoke({mode:"task",campaign:false,payload:{campaignId:"c1",title:"Task"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("assignee must be an active workspace member",async()=>{const{response,writes}=await invoke({mode:"task",assignee:false,payload:{campaignId:"c1",title:"Task",assignedTo:"u2"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
