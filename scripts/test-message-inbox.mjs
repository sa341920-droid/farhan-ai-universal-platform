import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as createThread} from "../functions/api/v2/inbox-threads.js";
import {onRequestPost as sendMessage} from "../functions/api/v2/inbox-messages.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",member=true,mode="thread",payload={subject:"Project update",message:"Please review the latest update.",recipientIds:["u2"]}}={}){
 const token="inbox-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{sql,values:args,
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_workspace_members WHERE user_id=?"))return member?{user_id:args[0]}:null;
   if(sql.includes("FROM v2_inbox_recipients WHERE thread_id=?"))return member?{id:"r1"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}},async batch(items){writes.push(...items.map(x=>({sql:x.sql,args:x.values})));return[]}};
 const request=new Request("https://app.example/api/v2/"+(mode==="thread"?"inbox-threads":"inbox-messages"),{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=inbox-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await(mode==="thread"?createThread:sendMessage)({request,env}),writes};
}
test("manager can create inbox thread",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.ok(writes.some(x=>x.sql.includes("INSERT INTO v2_inbox_threads")))});
test("viewer cannot create inbox thread",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("thread cannot include non-member recipient",async()=>{const{response,writes}=await invoke({member:false});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("member can send message to thread",async()=>{const{response,writes}=await invoke({mode:"message",payload:{threadId:"t1",message:"Follow-up"}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_inbox_messages/)});
test("non-recipient cannot send message",async()=>{const{response,writes}=await invoke({mode:"message",member:false,payload:{threadId:"t1",message:"Unauthorized"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
