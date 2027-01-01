import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost,onRequestPatch,onRequestDelete} from "../functions/api/v2/channel-assignments.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({method="POST",role="manager",targetActive=true,channelExists=true,body={}}={}){
 const token="channel-assignment-test",tokenHash=await hash(token),writes=[],reads=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u")){assert.equal(args[0],tokenHash);return{id:"manager-1",email:"manager@example.test",display_name:"Manager",role:"owner"}}
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w")){const uid=args[1];return uid==="manager-1"?(role?{role,status:"active"}:null):(targetActive?{role:"editor",status:"active"}:null)}
   if(sql.includes("SELECT id FROM v2_channels WHERE id=? AND workspace_id=?"))return channelExists&&args[0]==="channel-1"&&args[1]==="workspace-1"?{id:"channel-1"}:null;
   if(sql.includes("FROM v2_channel_assignments WHERE id=?"))return{id:"assignment-1",workspace_id:"workspace-1",user_id:"editor-1"};
   throw Error("Unexpected first query: "+sql);
  },
  async all(){reads.push({sql,args});return{results:[]}},
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const url="https://platform.example/api/v2/channel-assignments"+(method==="GET"?"?workspaceId=workspace-1":"");
 const payload=method==="POST"?{workspaceId:"workspace-1",channelId:"channel-1",userId:"editor-1",role:"editor",...body}:method==="PATCH"?{id:"assignment-1",role:"viewer",...body}:{id:"assignment-1",...body};
 const request=new Request(url,{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},...(method!=="GET"?{body:JSON.stringify(payload)}:{})});
 const handler={GET:onRequestGet,POST:onRequestPost,PATCH:onRequestPatch,DELETE:onRequestDelete}[method];
 return{response:await handler({request,env}),writes,reads};
}
test("workspace manager can assign an active member to a channel",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.ok(writes.some(x=>x.sql.startsWith("INSERT INTO v2_channel_assignments")))});
test("viewer cannot create channel assignments",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("assignment rejects users who are not active workspace members",async()=>{const{response,writes}=await invoke({targetActive:false});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("assignment rejects a channel outside the workspace",async()=>{const{response,writes}=await invoke({channelExists:false});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("workspace manager can list, change and remove assignments",async()=>{const list=await invoke({method:"GET"});assert.equal(list.response.status,200);assert.equal(list.reads.length,1);const update=await invoke({method:"PATCH"});assert.equal(update.response.status,200);assert.ok(update.writes.some(x=>x.sql.startsWith("UPDATE v2_channel_assignments")));const del=await invoke({method:"DELETE"});assert.equal(del.response.status,200);assert.ok(del.writes.some(x=>x.sql.startsWith("DELETE FROM v2_channel_assignments")))});
