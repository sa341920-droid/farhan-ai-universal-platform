import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost} from "../functions/api/v2/support-ticket-comments.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",ticket=true,payload={ticketId:"t1",body:"Customer update",visibility:"public"}}={}){
 const token="helpdesk-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_support_tickets WHERE id=?"))return ticket?{id:"t1"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/support-ticket-comments",{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=helpdesk-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await onRequestPost({request,env}),writes};
}
test("manager can add a public ticket comment",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_support_ticket_comments/)});
test("viewer cannot add ticket comments",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("internal notes require manager permission",async()=>{const{response,writes}=await invoke({role:"editor",payload:{ticketId:"t1",body:"Internal note",visibility:"internal"}});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("ticket from another workspace is rejected",async()=>{const{response,writes}=await invoke({ticket:false});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("invalid comment visibility is rejected",async()=>{const{response,writes}=await invoke({payload:{ticketId:"t1",body:"Note",visibility:"secret"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
