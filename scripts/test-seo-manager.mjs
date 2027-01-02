import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost} from "../functions/api/v2/seo-pages.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",payload={pagePath:"/products/mobile-cover",title:"Mobile Covers",metaDescription:"Browse mobile covers"}}={}){
 const token="seo-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/seo-pages",{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=seo-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await onRequestPost({request,env}),writes};
}
test("manager can create SEO metadata for a page",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_seo_pages/)});
test("viewer cannot create SEO metadata",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("page path must be local and safe",async()=>{const{response,writes}=await invoke({payload:{pagePath:"https://evil.example",title:"Bad"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("canonical URL must use HTTPS",async()=>{const{response,writes}=await invoke({payload:{pagePath:"/page",title:"Page",canonicalUrl:"http://example.test/page"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
