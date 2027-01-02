import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as createService} from "../functions/api/v2/bookable-services.js";
import {onRequestPost as createAppointment} from "../functions/api/v2/appointments.js";
import {onRequestPost as linkService} from "../functions/api/v2/appointment-services.js";
import {onRequestPost as assignStaff} from "../functions/api/v2/appointment-staff.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",customer=true,appointment=true,service=true,staff=true,mode="service",payload={serviceName:"Consultation",durationMinutes:60,price:1500}}={}){
 const token="appointment-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_customers WHERE id=?"))return customer?{id:"c1"}:null;
   if(sql.includes("FROM v2_appointments WHERE id=?"))return appointment?{id:"a1"}:null;
   if(sql.includes("FROM v2_bookable_services WHERE id=?"))return service?{id:"s1",price:1500,status:"active"}:null;
   if(sql.includes("FROM v2_workspace_members WHERE user_id=?"))return staff?{user_id:"u2"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const routes={service:createService,appointment:createAppointment,link:linkService,staff:assignStaff};
 const paths={service:"bookable-services",appointment:"appointments",link:"appointment-services",staff:"appointment-staff"};
 const request=new Request("https://app.example/api/v2/"+paths[mode],{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=appointment-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await routes[mode]({request,env}),writes};
}
test("manager can create a bookable service",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_bookable_services/)});
test("viewer cannot create services",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("invalid service duration is rejected",async()=>{const{response,writes}=await invoke({payload:{serviceName:"Bad",durationMinutes:0,price:100}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("existing appointment API remains functional",async()=>{const{response,writes}=await invoke({mode:"appointment",payload:{customerId:"c1",title:"Consultation",startAt:"2027-02-01T10:00:00Z",endAt:"2027-02-01T11:00:00Z"}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_appointments/)});
test("customer from another workspace is rejected",async()=>{const{response,writes}=await invoke({mode:"appointment",customer:false,payload:{customerId:"c1",title:"Consultation",startAt:"2027-02-01T10:00:00Z",endAt:"2027-02-01T11:00:00Z"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("service can be linked to an existing appointment",async()=>{const{response,writes}=await invoke({mode:"link",payload:{appointmentId:"a1",serviceId:"s1"}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_appointment_services/)});
test("staff can be assigned to an existing appointment",async()=>{const{response,writes}=await invoke({mode:"staff",payload:{appointmentId:"a1",staffUserId:"u2"}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_appointment_staff_assignments/)});
test("staff outside workspace is rejected",async()=>{const{response,writes}=await invoke({mode:"staff",staff:false,payload:{appointmentId:"a1",staffUserId:"u2"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
