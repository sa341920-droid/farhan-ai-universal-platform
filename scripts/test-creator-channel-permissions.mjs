import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as createContent} from "../functions/api/v2/creator/content.js";
import {onRequestPost as submitApproval,onRequestPatch as reviewApproval} from "../functions/api/v2/creator/approvals.js";
import {onRequestPost as createSchedule} from "../functions/api/v2/creator/schedule.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke(handler,{workspaceRole="editor",assignmentRole=null,method="POST",body={},contentStatus="draft"}={}){
 const token="creator-channel-permission-test",tokenHash=await hash(token),writes=[];
 const env={DB:{
  prepare(sql){return{bind(...args){return{sql,args,
   async first(){
    if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return{id:"user-1",email:"user@example.test",display_name:"User",role:"owner"};
    if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{role:workspaceRole,status:"active"};
    if(sql.includes("SELECT id FROM v2_brands"))return{id:"brand-1"};
    if(sql.includes("SELECT id FROM v2_channels WHERE id=? AND workspace_id=?"))return args[0]==="channel-1"&&args[1]==="workspace-1"?{id:"channel-1"}:null;
    if(sql.includes("SELECT role FROM v2_channel_assignments"))return assignmentRole?{role:assignmentRole}:null;
    if(sql.includes("SELECT id FROM v2_channel_assignments WHERE workspace_id=? AND channel_id=?"))return assignmentRole?{id:"assignment-1"}:null;
    if(sql.includes("FROM v2_creator_content WHERE id=?"))return{id:"content-1",workspace_id:"workspace-1",status:contentStatus,channel_id:"channel-1"};
    if(sql.includes("FROM v2_creator_approvals WHERE id=?"))return{id:"approval-1",workspace_id:"workspace-1",content_id:"content-1",status:"pending"};
    if(sql.includes("SELECT channel_id FROM v2_creator_content"))return{channel_id:"channel-1"};
    if(sql.includes("SELECT id FROM v2_creator_approvals WHERE content_id=?"))return null;
    throw Error("Unexpected first query: "+sql);
   },
   async run(){writes.push({sql,args});return{meta:{changes:1}}}
  }}}},
  async batch(stmts){writes.push(...stmts.map(x=>({sql:x.sql,args:x.args})));return[]}
 }};
 const url="https://platform.example/api/v2/creator/test";
 const request=new Request(url,{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},body:JSON.stringify(body)});
 const response=await handler({request,env});return{response,writes};
}
const contentBody={workspaceId:"workspace-1",channel_id:"channel-1",title:"Test content"};
test("assigned channel editor can create creator content",async()=>{const r=await invoke(createContent,{assignmentRole:"editor",body:contentBody});assert.equal(r.response.status,201);assert.ok(r.writes.some(x=>x.sql.startsWith("INSERT INTO v2_creator_content")))});
test("unassigned workspace editor cannot create content on an assigned channel",async()=>{const r=await invoke(createContent,{body:contentBody});assert.equal(r.response.status,403);assert.equal(r.writes.some(x=>x.sql.startsWith("INSERT INTO v2_creator_content")),false)});
test("assigned channel viewer cannot create content",async()=>{const r=await invoke(createContent,{workspaceRole:"viewer",assignmentRole:"viewer",body:contentBody});assert.equal(r.response.status,403)});
test("assigned channel editor can submit content for approval",async()=>{const r=await invoke(submitApproval,{assignmentRole:"editor",body:{contentId:"content-1"}});assert.equal(r.response.status,201);assert.ok(r.writes.some(x=>x.sql.startsWith("INSERT INTO v2_creator_approvals")))});
test("unassigned editor cannot submit content for approval",async()=>{const r=await invoke(submitApproval,{body:{contentId:"content-1"}});assert.equal(r.response.status,403);assert.equal(r.writes.some(x=>x.sql.startsWith("INSERT INTO v2_creator_approvals")),false)});
test("assigned channel manager can approve submitted content",async()=>{const r=await invoke(reviewApproval,{workspaceRole:"viewer",assignmentRole:"manager",method:"PATCH",body:{id:"approval-1",status:"approved"}});assert.equal(r.response.status,200);assert.ok(r.writes.some(x=>x.sql.startsWith("UPDATE v2_creator_approvals")))});
test("assigned channel editor cannot approve content",async()=>{const r=await invoke(reviewApproval,{workspaceRole:"viewer",assignmentRole:"editor",method:"PATCH",body:{id:"approval-1",status:"approved"}});assert.equal(r.response.status,403);assert.equal(r.writes.length,0)});
test("assigned channel editor can schedule approved content",async()=>{const r=await invoke(createSchedule,{assignmentRole:"editor",contentStatus:"approved",body:{contentId:"content-1",channelId:"channel-1",scheduledFor:"2099-01-01T12:00:00Z"}});assert.equal(r.response.status,201);assert.ok(r.writes.some(x=>x.sql.startsWith("INSERT INTO v2_creator_schedule")))});
test("unassigned editor cannot schedule content on an assigned channel",async()=>{const r=await invoke(createSchedule,{contentStatus:"approved",body:{contentId:"content-1",channelId:"channel-1",scheduledFor:"2099-01-01T12:00:00Z"}});assert.equal(r.response.status,403);assert.equal(r.writes.some(x=>x.sql.startsWith("INSERT INTO v2_creator_schedule")),false)});
