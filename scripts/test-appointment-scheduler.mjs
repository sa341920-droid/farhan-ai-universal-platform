import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as createService} from "../functions/api/v2/bookable-services.js";
import {onRequestPost as createAppointment} from "../functions/api/v2/appointments.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",service=true,mode="service",payload={serviceName:"Consultation",durationMinutes:60,price:1500}}={}){
 const token="appointment-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_bookable_services WHERE id=?"))return service?{id:"s1",status:"active"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/"+(mode==="service"?"bookable-services":"appointments"),{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=appointment-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await(mode==="service"?createService:createAppointment)({request,env}),writes};
}
test("manager can create a bookable service",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_bookable_services/)});
test("viewer cannot create services",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("invalid service duration is rejected",async()=>{const{response,writes}=await invoke({payload:{serviceName:"Bad",durationMinutes:0,price:100}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("manager can create appointment",async()=>{const{response,writes}=await invoke({mode:"appointment",payload:{serviceId:"s1",customerName:"Customer",startAt:"2027-02-01T10:00:00Z",endAt:"2027-02-01T11:00:00Z"}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_appointments/)});
test("service from another workspace is rejected",async()=>{const{response,writes}=await invoke({mode:"appointment",service:false,payload:{serviceId:"s1",customerName:"Customer",startAt:"2027-02-01T10:00:00Z",endAt:"2027-02-01T11:00:00Z"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("appointment end must be after start",async()=>{const{response,writes}=await invoke({mode:"appointment",payload:{serviceId:"s1",customerName:"Customer",startAt:"2027-02-01T11:00:00Z",endAt:"2027-02-01T10:00:00Z"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
