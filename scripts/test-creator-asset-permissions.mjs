import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost} from "../functions/api/v2/creator/assets.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke(handler,{role="editor",assignmentRole=null,channelId="channel-1",method="POST"}={}){
 const token="creator-asset-channel-test",tokenHash=await hash(token),writes=[],reads=[];
 const env={DB:{prepare(sql){return{bind(...args){return{sql,args,
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return{id:"user-1",email:"u@example.test",display_name:"User",role:"owner"};
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{role,status:"active"};
   if(sql.includes("SELECT id FROM v2_brands"))return{id:"brand-1"};
   if(sql.includes("SELECT id FROM v2_channels WHERE id=? AND workspace_id=?"))return args[0]==="channel-1"&&args[1]==="workspace-1"?{id:"channel-1"}:null;
   if(sql.includes("SELECT role FROM v2_channel_assignments"))return assignmentRole?{role:assignmentRole}:null;
   if(sql.includes("SELECT id FROM v2_channel_assignments WHERE workspace_id=? AND channel_id=?"))return assignmentRole?{id:"assignment-1"}:null;
   throw Error("Unexpected first query: "+sql);
  },
  async all(){reads.push({sql,args});return{results:[]}},
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const url="https://platform.example/api/v2/creator/assets"+(method==="GET"?"?workspaceId=workspace-1":"");
 const request=new Request(url,{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},...(method==="GET"?{}:{body:JSON.stringify({workspaceId:"workspace-1",asset_name:"Approved logo",asset_type:"image",rights_status:"owned",channel_id:channelId})})});
 return{response:await handler({request,env}),writes,reads};
}
test("assigned channel editor can register channel-scoped asset metadata",async()=>{const r=await invoke(onRequestPost,{assignmentRole:"editor"});assert.equal(r.response.status,201);assert.ok(r.writes.some(x=>x.sql.includes("INSERT INTO v2_creator_assets")&&x.sql.includes("channel_id")))});
test("unassigned editor cannot register asset for an assigned channel",async()=>{const r=await invoke(onRequestPost);assert.equal(r.response.status,403);assert.equal(r.writes.length,0)});
test("viewer cannot register channel asset",async()=>{const r=await invoke(onRequestPost,{role:"viewer",assignmentRole:"viewer"});assert.equal(r.response.status,403)});
test("cross-workspace channel is rejected",async()=>{const r=await invoke(onRequestPost,{assignmentRole:"editor",channelId:"channel-other"});assert.equal(r.response.status,403);assert.equal(r.writes.length,0)});
test("asset listing filters assigned channel assets for ordinary members",async()=>{const r=await invoke(onRequestGet,{method:"GET"});assert.equal(r.response.status,200);assert.match(r.reads[0].sql,/v2_channel_assignments/);assert.deepEqual(r.reads[0].args,["workspace-1","user-1"])});
test("workspace manager can register assets without channel assignment",async()=>{const r=await invoke(onRequestPost,{role:"manager",channelId:""});assert.equal(r.response.status,201)});
