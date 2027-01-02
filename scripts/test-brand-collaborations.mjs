import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as createPartner} from "../functions/api/v2/brand-partners.js";
import {onRequestPost as createCollaboration} from "../functions/api/v2/brand-collaborations.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",partner=true,assignee=true,mode="partner",payload={brandName:"Brand A",contactName:"Contact",email:"brand@example.test"}}={}){
 const token="brand-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_brand_partners WHERE id=?"))return partner?{id:"p1"}:null;
   if(sql.includes("FROM v2_workspace_members WHERE user_id=?"))return assignee?{user_id:"u2"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/"+(mode==="partner"?"brand-partners":"brand-collaborations"),{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=brand-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await(mode==="partner"?createPartner:createCollaboration)({request,env}),writes};
}
test("manager can create a brand partner",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_brand_partners/)});
test("viewer cannot create a brand partner",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("manager can create a brand collaboration",async()=>{const{response,writes}=await invoke({mode:"collaboration",payload:{partnerId:"p1",title:"Launch partnership",compensation:5000,currency:"PKR",assignedTo:"u2"}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_brand_collaborations/)});
test("brand partner from another workspace is rejected",async()=>{const{response,writes}=await invoke({mode:"collaboration",partner:false,payload:{partnerId:"p1",title:"Deal"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("negative collaboration compensation is rejected",async()=>{const{response,writes}=await invoke({mode:"collaboration",payload:{partnerId:"p1",title:"Deal",compensation:-1}});assert.equal(response.status,400);assert.equal(writes.length,0)});
