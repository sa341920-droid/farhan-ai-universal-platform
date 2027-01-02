import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet} from "../functions/api/v2/global-search.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="viewer",q="royal"}={}){
 const token="global-search-test",tokenHash=await hash(token),queries=[];
 const env={DB:{prepare(sql){queries.push(sql);return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   return null;
  },
  async all(){return{results:sql.includes("FROM v2_customers")?[{id:"c1",type:"customer",title:"Royal Customer",detail:"0300"}]:sql.includes("FROM v2_products")?[{id:"p1",type:"product",title:"Royal Cover",detail:"SKU-1"}]:[{id:"o1",type:"order",title:"ORD-1",detail:"pending"}]}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/global-search?q="+encodeURIComponent(q),{headers:{cookie:"farhan_v2_session=global-search-test","X-Workspace-Id":"w1"}});
 return{response:await onRequestGet({request,env}),queries};
}
test("authenticated workspace search returns customer, product and order results",async()=>{const{response,queries}=await invoke();const d=await response.json();assert.equal(response.status,200);assert.equal(d.total,3);assert.deepEqual(d.items.map(x=>x.type),["customer","product","order"]);assert.equal(queries.length,5)});
test("search query must contain at least two characters",async()=>{const{response}=await invoke({q:"x"});assert.equal(response.status,400)});
test("search queries are workspace-scoped",async()=>{const{queries}=await invoke();assert.ok(queries.filter(x=>x.includes("FROM v2_customers")||x.includes("FROM v2_products")||x.includes("FROM v2_orders")).every(x=>x.includes("workspace_id=?")))});
