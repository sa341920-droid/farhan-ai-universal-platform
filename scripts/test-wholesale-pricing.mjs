import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost,onRequestPatch} from "../functions/api/v2/wholesale-pricing.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",product=true,method="POST",payload={productId:"p1",minQuantity:5,unitPrice:90}}={}){
 const token="wholesale-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_products WHERE id=?"))return product?{id:"p1"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/wholesale-pricing",{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session=wholesale-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 const response=method==="PATCH"?await onRequestPatch({request,env}):await onRequestPost({request,env});
 return{response,writes};
}
test("manager can create a wholesale price tier",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_wholesale_price_tiers/)});
test("viewer cannot create wholesale pricing",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("product from another workspace is rejected",async()=>{const{response,writes}=await invoke({product:false});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("minimum quantity must be at least two",async()=>{const{response,writes}=await invoke({payload:{productId:"p1",minQuantity:1,unitPrice:90}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("wholesale tier can be disabled",async()=>{const{response,writes}=await invoke({method:"PATCH",payload:{id:"t1",active:false}});assert.equal(response.status,200);assert.equal(writes[0].args[0],1);assert.equal(writes[0].args[1],0)});
test("invalid unit price update is rejected",async()=>{const{response,writes}=await invoke({method:"PATCH",payload:{id:"t1",unitPrice:-1}});assert.equal(response.status,400);assert.equal(writes.length,0)});
