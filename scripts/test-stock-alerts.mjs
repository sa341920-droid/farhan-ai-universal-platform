import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import * as alerts from "../functions/api/v2/stock-alerts.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke(handler,{role="manager",payload={productId:"p1",threshold:5,enabled:true},product=true}={}){
 const token="stock-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"W",slug:"w",role};if(sql.includes("SELECT id FROM v2_products"))return product?{id:"p1"}:null;return null},async all(){return{results:[{product_id:"p1",name:"Paper",stock:3,threshold:5,enabled:1},{product_id:"p2",name:"Ink",stock:8,threshold:4,enabled:1},{product_id:"p3",name:"Box",stock:0,threshold:0,enabled:0}]}},async run(){writes.push({sql,args});return{meta:{changes:1}}}}}}}}};
 const request=new Request("https://app.example/api/v2/stock-alerts",{method:handler===alerts.onRequestGet?"GET":"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=stock-test","X-Workspace-Id":"w1"},body:handler===alerts.onRequestGet?undefined:JSON.stringify(payload)});
 return{response:await handler({request,env}),writes};
}
test("GET derives low stock only for enabled rules",async()=>{const{response}=await invoke(alerts.onRequestGet);const d=await response.json();assert.equal(response.status,200);assert.equal(d.lowStockCount,1);assert.equal(d.items[0].low_stock,true);assert.equal(d.items[2].low_stock,false)});
test("manager can save a threshold",async()=>{const{response,writes}=await invoke(alerts.onRequestPost);assert.equal(response.status,200);assert.match(writes[0].sql,/ON CONFLICT\(workspace_id,product_id\)/);assert.equal(writes[0].args[3],5)});
test("disabled rule is persisted as disabled",async()=>{const{response,writes}=await invoke(alerts.onRequestPost,{payload:{productId:"p1",threshold:0,enabled:false}});assert.equal(response.status,200);assert.equal(writes[0].args[4],0)});
test("negative threshold is rejected",async()=>{const{response,writes}=await invoke(alerts.onRequestPost,{payload:{productId:"p1",threshold:-1}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("nonexistent or cross-workspace product is rejected",async()=>{const{response,writes}=await invoke(alerts.onRequestPost,{product:false});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("viewer cannot change stock rules",async()=>{const{response,writes}=await invoke(alerts.onRequestPost,{role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
