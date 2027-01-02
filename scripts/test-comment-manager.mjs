import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as importComment} from "../functions/api/v2/social-comments.js";
import {onRequestPost as draftReply,onRequestPatch as approveReply} from "../functions/api/v2/social-comment-replies.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",comment=true,mode="comment",payload={platform:"instagram",authorName:"Customer",commentText:"Great product!"}}={}){
 const token="comment-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_social_comments WHERE id=?"))return comment?{id:"c1"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/"+(mode==="comment"?"social-comments":"social-comment-replies"),{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=comment-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await(mode==="comment"?importComment:draftReply)({request,env}),writes};
}
test("manager can import a social comment",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_social_comments/)});
test("viewer cannot import comments",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("manager can draft a reply to an owned comment",async()=>{const{response,writes}=await invoke({mode:"reply",payload:{commentId:"c1",replyText:"Thank you!"}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_social_comment_replies/)});
test("comment from another workspace is rejected",async()=>{const{response,writes}=await invoke({mode:"reply",comment:false,payload:{commentId:"c1",replyText:"Reply"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("empty comment text is rejected",async()=>{const{response,writes}=await invoke({payload:{platform:"facebook",authorName:"User",commentText:""}});assert.equal(response.status,400);assert.equal(writes.length,0)});

async function invokeApprove({role="manager",payload={id:"reply1",status:"approved"}}={}){
 const token="comment-approve-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/social-comment-replies",{method:"PATCH",headers:{"content-type":"application/json",cookie:"farhan_v2_session=comment-approve-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await approveReply({request,env}),writes};
}
test("manager can approve a saved reply draft",async()=>{const{response,writes}=await invokeApprove();assert.equal(response.status,200);assert.match(writes[0].sql,/UPDATE v2_social_comment_replies/)});
test("viewer cannot approve reply drafts",async()=>{const{response,writes}=await invokeApprove({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
