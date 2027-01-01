import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost,onRequestPatch} from "../functions/api/v2/purchases.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({method="POST",role="manager",workspace=true,supplier=true,product=true,order={id:"po-1",status:"ordered"},item={id:"line-1",order_id:"po-1",quantity:5,received_quantity:1,product_id:"p1",status:"ordered"},summary={total:1,complete:1},body={supplier_id:"s1",order_date:"2027-01-02",currency:"PKR",items:[{description:"Paper",product_id:"p1",quantity:5,unit_cost:100}]}}={}){
 const token="purchase-test",tokenHash=await hash(token),writes=[],reads=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
 async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test",role:"owner"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return workspace?{id:"w1",name:"Workspace",slug:"w",role}:null;if(sql.includes("FROM v2_suppliers"))return supplier?{id:args[0]}:null;if(sql.includes("FROM v2_products"))return product?{id:args[0]}:null;if(sql.includes("FROM v2_purchase_order_items i JOIN"))return item;if(sql.startsWith("SELECT COUNT(*) AS total"))return summary;if(sql.startsWith("SELECT status FROM v2_purchase_orders"))return order;if(sql.startsWith("SELECT COALESCE(SUM(received_quantity)"))return{qty:0};throw Error("Unexpected first query: "+sql)},
 async all(){reads.push({sql,args});return{results:[]}},
 async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}},batch:async statements=>{writes.push(...statements.map(s=>({sql:s.sql,args:s.values||[]})));return[]}}};
 const request=new Request("https://app.example/api/v2/purchases",{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},...(method!=="GET"?{body:JSON.stringify(body)}:{})});
 const response=await({GET:onRequestGet,POST:onRequestPost,PATCH:onRequestPatch}[method])({request,env});return{response,writes,reads};
}
test("purchase orders list is workspace scoped",async()=>{const{response,reads}=await invoke({method:"GET"});assert.equal(response.status,200);assert.ok(reads.every(x=>x.sql.includes("workspace_id=?")));});
test("workspace membership required",async()=>{const{response,reads}=await invoke({method:"GET",workspace:false});assert.equal(response.status,403);assert.equal(reads.length,0);});
test("manager creates a draft purchase order",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.equal(writes.length,2);});
test("supplier must belong to workspace",async()=>{const{response,writes}=await invoke({supplier:false});assert.equal(response.status,404);assert.equal(writes.length,0);});
test("product must belong to workspace",async()=>{const{response,writes}=await invoke({product:false});assert.equal(response.status,404);assert.equal(writes.length,0);});
test("viewer cannot create purchase orders",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("purchase order can be marked ordered",async()=>{const{response,writes}=await invoke({method:"PATCH",body:{id:"po-1",status:"ordered"},order:{id:"po-1",status:"draft"}});assert.equal(response.status,200);assert.ok(writes[0].sql.includes("UPDATE v2_purchase_orders"));});
test("cannot skip purchase order lifecycle",async()=>{const{response,writes}=await invoke({method:"PATCH",body:{id:"po-1",status:"received"},order:{id:"po-1",status:"draft"}});assert.equal(response.status,409);assert.equal(writes.length,0);});
test("partial receiving records stock receipt and updates order status",async()=>{const{response,writes}=await invoke({method:"PATCH",body:{id:"po-1",item_id:"line-1",receive_quantity:2,reference_code:"GRN-1"},summary:{total:2,complete:1}});assert.equal(response.status,200);assert.ok(writes.some(x=>x.sql.includes("UPDATE v2_purchase_order_items")));});
test("receiving more than outstanding quantity rejected",async()=>{const{response,writes}=await invoke({method:"PATCH",item:{id:"line-1",order_id:"po-1",quantity:5,received_quantity:4,product_id:"p1",status:"ordered"},body:{id:"po-1",item_id:"line-1",receive_quantity:2}});assert.equal(response.status,409);assert.equal(writes.length,0);});
