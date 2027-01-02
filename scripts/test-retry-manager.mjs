import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost} from "../functions/api/v2/retry-manager.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="owner",authenticated=true,method="POST",payload={action:"record_failure",source_type:"scheduled_task",source_id:"task-1",error_code:"TIMEOUT",error_message:"Provider timeout"},row={id:"failure-1",attempt_number:1,max_attempts:3,status:"failed"}}={}){
 const token="retry-manager-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return authenticated&&args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};if(sql.includes("SELECT id,attempt_number,max_attempts,status FROM v2_automation_failures"))return row;return null;},
  async all(){return{results:[]};},async run(){writes.push({sql,args});return{meta:{changes:1}};}
 }}}}}};
 const request=new Request("https://app.example/api/v2/retry-manager",{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session=retry-manager-test","X-Workspace-Id":"w1"},body:method==="POST"?JSON.stringify(payload):undefined});
 return{response:await(method==="GET"?onRequestGet:onRequestPost)({request,env}),writes};
}
test("owner can record a bounded automation failure",async()=>{const{response,writes}=await invoke();const d=await response.json();assert.equal(response.status,200);assert.equal(d.status,"failed");assert.match(writes[0].sql,/INSERT INTO v2_automation_failures/);});
test("admin can queue a retry with exponential delay",async()=>{const{response,writes}=await invoke({role:"admin",payload:{action:"schedule_retry",id:"failure-1"}});const d=await response.json();assert.equal(response.status,200);assert.equal(d.status,"retry_queued");assert.ok(Date.parse(d.retry_at)>Date.now());assert.match(writes[0].sql,/UPDATE v2_automation_failures/);});
test("manager cannot record failures",async()=>{const{response,writes}=await invoke({role:"manager"});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("unauthenticated request is rejected",async()=>{const{response,writes}=await invoke({authenticated:false});assert.equal(response.status,401);assert.equal(writes.length,0);});
test("retry refuses a record that is not failed",async()=>{const{response,writes}=await invoke({payload:{action:"schedule_retry",id:"failure-1"},row:{id:"failure-1",attempt_number:1,max_attempts:3,status:"retry_queued"}});assert.equal(response.status,409);assert.equal(writes.length,0);});
test("retry refuses records at maximum attempts",async()=>{const{response,writes}=await invoke({payload:{action:"schedule_retry",id:"failure-1"},row:{id:"failure-1",attempt_number:3,max_attempts:3,status:"failed"}});assert.equal(response.status,409);assert.match(writes[0].sql,/status='abandoned'/);});
test("GET lists workspace failures",async()=>{const{response}=await invoke({method:"GET"});const d=await response.json();assert.equal(response.status,200);assert.ok(Array.isArray(d.failures));});
