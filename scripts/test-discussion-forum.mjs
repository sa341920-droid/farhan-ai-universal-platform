import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as createCategory} from "../functions/api/v2/forum-categories.js";
import {onRequestPost as createTopic} from "../functions/api/v2/forum-topics.js";
import {onRequestPost as createPost} from "../functions/api/v2/forum-posts.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",category=true,topic=true,mode="category",payload={name:"General Discussion"}}={}){
 const token="forum-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_forum_categories WHERE id=?"))return category?{id:"c1"}:null;
   if(sql.includes("FROM v2_forum_topics WHERE id=?"))return topic?{id:"t1",status:"open"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const routes={category:createCategory,topic:createTopic,post:createPost};
 const paths={category:"forum-categories",topic:"forum-topics",post:"forum-posts"};
 const request=new Request("https://app.example/api/v2/"+paths[mode],{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=forum-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await routes[mode]({request,env}),writes};
}
test("manager can create forum category",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_forum_categories/)});
test("viewer cannot create forum categories",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("manager can create forum topic",async()=>{const{response,writes}=await invoke({mode:"topic",payload:{categoryId:"c1",title:"Welcome",bodyText:"Welcome to the forum"}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_forum_topics/)});
test("category from another workspace is rejected",async()=>{const{response,writes}=await invoke({mode:"topic",category:false,payload:{categoryId:"c1",title:"Topic",bodyText:"Body"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("manager can reply to open topic",async()=>{const{response,writes}=await invoke({mode:"post",payload:{topicId:"t1",bodyText:"Thanks for sharing"}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_forum_posts/)});
test("locked or foreign topic is rejected",async()=>{const{response,writes}=await invoke({mode:"post",topic:false,payload:{topicId:"t1",bodyText:"Reply"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
