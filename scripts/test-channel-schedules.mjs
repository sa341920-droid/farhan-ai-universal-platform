import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost,onRequestPatch} from "../functions/api/v2/channel-schedules.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;

async function invoke({role="manager",method="POST",workspaceId="workspace-1",body={}}={}){
 const token="channel-schedule-route-test";
 const tokenHash=await hash(token);
 const writes=[],reads=[];
 const env={DB:{
  prepare(sql){
   return {bind(...args){
    return {
     async first(){
      if(sql.includes("FROM v2_sessions s JOIN v2_users u")){
       assert.equal(args[0],tokenHash);
       return {id:"user-1",email:"owner@example.test",display_name:"Owner",role:"owner"};
      }
      if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return role?{role,status:"active"}:null;
      if(sql.includes("SELECT id FROM v2_channels WHERE id=? AND workspace_id=?"))
       return args[0]==="channel-1"&&args[1]===workspaceId?{id:"channel-1"}:null;
      if(sql.includes("FROM v2_channel_schedules WHERE id=?"))
       return {id:"schedule-1",workspace_id:workspaceId,timezone:"Asia/Karachi",schedule_json:"[]",enabled:1};
      throw Error("Unexpected first query: "+sql);
     },
     async all(){reads.push(sql);return {results:[]};},
     async run(){writes.push({sql,args});return {meta:{changes:1}};}
    };
   }};
  }
 }};
 const url="https://platform.example/api/v2/channel-schedules"+(method==="GET"?"?workspaceId="+workspaceId:"");
 const request=new Request(url,{
  method,
  headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},
  ...(method!=="GET"?{body:JSON.stringify(method==="PATCH"?{id:"schedule-1",...body}:{workspaceId,channelId:"channel-1",schedule:[{day:1,time:"09:30"}],...body})}:{})
 });
 const handler=method==="GET"?onRequestGet:method==="PATCH"?onRequestPatch:onRequestPost;
 return {response:await handler({request,env}),writes,reads};
}
test("manager can create a validated channel schedule",async()=>{
 const {response,writes}=await invoke();
 assert.equal(response.status,201);
 assert.ok(writes.some(x=>x.sql.startsWith("INSERT INTO v2_channel_schedules")));
});
test("viewer cannot create a channel schedule",async()=>{
 const {response,writes}=await invoke({role:"viewer"});
 assert.equal(response.status,403);
 assert.equal(writes.some(x=>x.sql.startsWith("INSERT INTO v2_channel_schedules")),false);
});
test("non-member cannot list another workspace schedules",async()=>{
 const {response,reads}=await invoke({role:null,method:"GET",workspaceId:"workspace-other"});
 assert.equal(response.status,403);
 assert.equal(reads.length,0);
});
test("schedule cannot reference a channel from another workspace",async()=>{
 const {response,writes}=await invoke({body:{channelId:"channel-other"}});
 assert.equal(response.status,403);
 assert.equal(writes.some(x=>x.sql.startsWith("INSERT INTO v2_channel_schedules")),false);
});
test("invalid timezone and duplicate schedule slots are rejected",async()=>{
 const badZone=await invoke({body:{timezone:"Not/AZone"}});
 assert.equal(badZone.response.status,400);
 const duplicate=await invoke({body:{schedule:[{day:1,time:"09:30"},{day:1,time:"09:30"}]}});
 assert.equal(duplicate.response.status,400);
});
test("manager can update an existing schedule",async()=>{
 const {response,writes}=await invoke({method:"PATCH",body:{enabled:false,timezone:"UTC"}});
 assert.equal(response.status,200);
 assert.ok(writes.some(x=>x.sql.startsWith("UPDATE v2_channel_schedules")));
});
