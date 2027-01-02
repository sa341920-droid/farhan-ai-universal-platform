import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as createEvent} from "../functions/api/v2/events.js";
import {onRequestPost as registerEvent} from "../functions/api/v2/event-registrations.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",event=true,mode="event",payload={title:"Workshop",startAt:"2027-01-10T10:00:00Z",endAt:"2027-01-10T12:00:00Z",capacity:10}}={}){
 const token="event-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_events WHERE id=?"))return event?{id:"e1",status:"published"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/"+(mode==="event"?"events":"event-registrations"),{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=event-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await(mode==="event"?createEvent:registerEvent)({request,env}),writes};
}
test("manager can create an event",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_events/)});
test("viewer cannot create an event",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("event end must be after start",async()=>{const{response,writes}=await invoke({payload:{title:"Bad",startAt:"2027-01-10T12:00:00Z",endAt:"2027-01-10T10:00:00Z"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("manager can register attendee in a published event",async()=>{const{response,writes}=await invoke({mode:"registration",payload:{eventId:"e1",attendeeName:"Attendee",email:"a@example.test"}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_event_registrations/)});
test("event from another workspace is rejected",async()=>{const{response,writes}=await invoke({mode:"registration",event:false,payload:{eventId:"e1",attendeeName:"Attendee",email:"a@example.test"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("invalid attendee email is rejected",async()=>{const{response,writes}=await invoke({mode:"registration",payload:{eventId:"e1",attendeeName:"Attendee",email:"bad"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
