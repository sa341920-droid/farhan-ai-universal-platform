import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as addSubscriber} from "../functions/api/v2/newsletter-subscribers.js";
import {onRequestPost as createNewsletter} from "../functions/api/v2/newsletters.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",mode="subscriber",payload={email:"subscriber@example.test",fullName:"Subscriber"}}={}){
 const token="newsletter-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/"+(mode==="subscriber"?"newsletter-subscribers":"newsletters"),{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=newsletter-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await(mode==="subscriber"?addSubscriber:createNewsletter)({request,env}),writes};
}
test("manager can add newsletter subscriber",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_newsletter_subscribers/)});
test("viewer cannot add subscriber",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("invalid subscriber email is rejected",async()=>{const{response,writes}=await invoke({payload:{email:"bad-email"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("manager can create newsletter draft",async()=>{const{response,writes}=await invoke({mode:"newsletter",payload:{subject:"Monthly Update",bodyText:"Hello subscribers"}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_newsletters/)});
test("newsletter body is required",async()=>{const{response,writes}=await invoke({mode:"newsletter",payload:{subject:"Empty"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
