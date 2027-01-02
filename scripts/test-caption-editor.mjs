import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost,onRequestPatch} from "../functions/api/v2/captions.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",payload={title:"Product launch",platform:"instagram",caption:"New arrivals are here!",hashtags:["mobile","printing"]}}={}){
 const token="caption-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/captions",{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=caption-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await onRequestPost({request,env}),writes};
}
test("manager can save a platform caption draft",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_caption_drafts/)});
test("viewer cannot save caption drafts",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("invalid platform is rejected",async()=>{const{response,writes}=await invoke({payload:{title:"Caption",platform:"unknown",caption:"Text"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("caption text is required",async()=>{const{response,writes}=await invoke({payload:{title:"Caption",platform:"facebook",caption:""}});assert.equal(response.status,400);assert.equal(writes.length,0)});

async function invokePatch({role="manager",payload={id:"cap1",caption:"Updated caption",hashtags:["fresh"]}}={}){
 const token="caption-patch-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/captions",{method:"PATCH",headers:{"content-type":"application/json",cookie:"farhan_v2_session=caption-patch-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await onRequestPatch({request,env}),writes};
}
test("manager can edit saved caption text and hashtags",async()=>{const{response,writes}=await invokePatch();assert.equal(response.status,200);assert.match(writes[0].sql,/UPDATE v2_caption_drafts/);assert.equal(writes[0].args[7],'["fresh"]')});
test("viewer cannot edit saved captions",async()=>{const{response,writes}=await invokePatch({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
