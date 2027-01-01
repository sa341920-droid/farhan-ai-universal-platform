import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPatch} from "../functions/api/v2/order-management.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({method="PATCH",role="manager",workspace=true,order={fulfillment_status:"draft"},batchChanges=1,body={id:"o1",fulfillment_status:"confirmed"}}={}){
 const token="order-manager-test",tokenHash=await hash(token),writes=[],reads=[];
 const env={DB:{prepare(sql){return{bind(...args){return{sql,args,async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test",role:"owner"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return workspace?{id:"w1",name:"Workspace",slug:"w",role}:null;if(sql.startsWith("SELECT fulfillment_status FROM v2_orders"))return order;throw Error("Unexpected first query: "+sql)},async all(){reads.push({sql,args});return{results:[]}},async run(){writes.push({sql,args});return{meta:{changes:1}}}}}}},batch:async statements=>{writes.push(...statements.map(s=>({sql:s.sql,args:s.args||[]})));return[{meta:{changes:batchChanges}},{meta:{changes:1}}]}}};
 const request=new Request("https://app.example/api/v2/order-management"+(method==="GET"?"?status=draft":""),{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},...(method!=="GET"?{body:JSON.stringify(body)}:{})});
 const response=await({GET:onRequestGet,PATCH:onRequestPatch}[method])({request,env});return{response,writes,reads};
}
test("order manager list is workspace scoped",async()=>{const{response,reads}=await invoke({method:"GET"});assert.equal(response.status,200);assert.ok(reads.every(x=>x.sql.includes("workspace_id=?")));});
test("workspace membership required",async()=>{const{response,reads}=await invoke({method:"GET",workspace:false});assert.equal(response.status,403);assert.equal(reads.length,0);});
test("manager advances draft order to confirmed and records history",async()=>{const{response,writes}=await invoke();assert.equal(response.status,200);assert.equal(writes.length,2);});
test("viewer cannot update fulfilment",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("foreign order is not exposed",async()=>{const{response,writes}=await invoke({order:null});assert.equal(response.status,404);assert.equal(writes.length,0);});
test("invalid lifecycle transition rejected",async()=>{const{response,writes}=await invoke({body:{id:"o1",fulfillment_status:"delivered"},order:{fulfillment_status:"draft"}});assert.equal(response.status,409);assert.equal(writes.length,0);});
test("shipped order can be delivered",async()=>{const{response,writes}=await invoke({body:{id:"o1",fulfillment_status:"delivered"},order:{fulfillment_status:"shipped"}});assert.equal(response.status,200);assert.ok(writes[0].sql.includes("UPDATE v2_orders"));});
test("concurrent order change is rejected",async()=>{const{response}=await invoke({batchChanges:0});assert.equal(response.status,409);});
