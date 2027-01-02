import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as createSource} from "../functions/api/v2/content-sources.js";
import {onRequestPost as createVariant} from "../functions/api/v2/content-variants.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",source=true,mode="source",payload={title:"Long Form Article",sourceType:"article",sourceText:"The full original content"}}={}){
 const token="repurpose-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_content_sources WHERE id=?"))return source?{id:"s1"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/"+(mode==="source"?"content-sources":"content-variants"),{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=repurpose-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await(mode==="source"?createSource:createVariant)({request,env}),writes};
}
test("manager can save source content",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_content_sources/)});
test("viewer cannot create source content",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("manager can create platform content variant",async()=>{const{response,writes}=await invoke({mode:"variant",payload:{sourceId:"s1",platform:"instagram",title:"Short caption",contentText:"Repurposed content",hashtags:["brand"]}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_content_variants/)});
test("source from another workspace is rejected",async()=>{const{response,writes}=await invoke({mode:"variant",source:false,payload:{sourceId:"s1",platform:"facebook",title:"Variant",contentText:"Text"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("variant requires content text",async()=>{const{response,writes}=await invoke({mode:"variant",payload:{sourceId:"s1",platform:"facebook",title:"Variant",contentText:""}});assert.equal(response.status,400);assert.equal(writes.length,0)});
