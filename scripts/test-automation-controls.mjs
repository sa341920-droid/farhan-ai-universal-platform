import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost} from "../functions/api/v2/automation-controls.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="owner",authenticated=true,method="POST",payload={action:"create_trigger",event_key:"order.created",action_key:"notify_owner"}}={}){
 const token="automation-controls-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return authenticated&&args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};return null;},
  async all(){return{results:[]};},async run(){writes.push({sql,args});return{meta:{changes:1}};}
 }}}}}};
 const request=new Request("https://app.example/api/v2/automation-controls",{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session=automation-controls-test","X-Workspace-Id":"w1"},body:method==="POST"?JSON.stringify(payload):undefined});
 return{response:await(method==="GET"?onRequestGet:onRequestPost)({request,env}),writes};
}
test("owner can create a disabled-by-default event trigger",async()=>{const{response,writes}=await invoke();const d=await response.json();assert.equal(response.status,200);assert.equal(d.enabled,false);assert.match(writes[0].sql,/v2_event_triggers/);});
test("admin can register an HTTPS webhook but delivery stays disabled",async()=>{const{response,writes}=await invoke({role:"admin",payload:{action:"create_webhook",event_key:"order.created",endpoint_url:"https://hooks.example.com/events"}});const d=await response.json();assert.equal(response.status,200);assert.equal(d.status,"disabled");assert.equal(d.delivery,"not_configured");assert.match(writes[0].sql,/v2_webhook_subscriptions/);});
test("owner can schedule a future task record",async()=>{const{response,writes}=await invoke({payload:{action:"schedule_task",task_type:"report.generate",run_at:"2099-01-01T00:00:00Z",payload:{format:"csv"}}});const d=await response.json();assert.equal(response.status,200);assert.equal(d.execution,"not_configured");assert.match(writes[0].sql,/v2_scheduled_tasks/);});
test("manager cannot create automation controls",async()=>{const{response,writes}=await invoke({role:"manager"});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("webhook rejects non-HTTPS URL",async()=>{const{response,writes}=await invoke({payload:{action:"create_webhook",event_key:"order.created",endpoint_url:"http://localhost/hook"}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("invalid past schedule is rejected",async()=>{const{response,writes}=await invoke({payload:{action:"schedule_task",task_type:"report.generate",run_at:"2020-01-01T00:00:00Z",payload:{}}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("GET lists workspace automation controls",async()=>{const{response}=await invoke({method:"GET"});const d=await response.json();assert.equal(response.status,200);assert.ok(Array.isArray(d.webhooks));assert.match(d.note,/execution and webhook delivery/);});
