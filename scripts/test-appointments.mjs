import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost,onRequestPatch} from "../functions/api/v2/appointments.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",customer=true,method="POST",payload={customerId:"c1",title:"Customer meeting",startAt:"2027-01-03T10:00:00+05:00",endAt:"2027-01-03T10:30:00+05:00"}}={}){
 const token="appointment-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_customers WHERE id=?"))return customer?{id:"c1"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/appointments",{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session=appointment-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 const response=method==="PATCH"?await onRequestPatch({request,env}):await onRequestPost({request,env});
 return{response,writes};
}
test("manager can create a workspace appointment",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_appointments/)});
test("viewer cannot create an appointment",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("customer from another workspace is rejected",async()=>{const{response,writes}=await invoke({customer:false});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("appointment end must be after start",async()=>{const{response,writes}=await invoke({payload:{customerId:"c1",title:"Invalid",startAt:"2027-01-03T10:30:00Z",endAt:"2027-01-03T10:00:00Z"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("appointment can be marked completed",async()=>{const{response,writes}=await invoke({method:"PATCH",payload:{id:"a1",status:"completed"}});assert.equal(response.status,200);assert.match(writes[0].sql,/UPDATE v2_appointments SET status/)});
test("invalid appointment status is rejected",async()=>{const{response,writes}=await invoke({method:"PATCH",payload:{id:"a1",status:"unknown"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
