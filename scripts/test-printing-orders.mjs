import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost,onRequestPatch} from "../functions/api/v2/printing-orders.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({method="POST",role="manager",workspace=true,client=true,row={proof_status:"pending",production_status:"awaiting_proof"},body={client_name:"Client",print_type:"DTF",quantity:2,price:100,currency:"PKR"}}={}){
 const token="printing-order-test",tokenHash=await hash(token),writes=[],reads=[];
 const env={DB:{prepare(sql){return{bind(...args){return{sql,args,async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test",role:"owner"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return workspace?{id:"w1",name:"Workspace",slug:"w",role}:null;if(sql.startsWith("SELECT id,name FROM v2_clients"))return client?{id:args[0],name:"Client"}:null;if(sql.startsWith("SELECT proof_status,production_status"))return row;throw Error("Unexpected first query: "+sql)},async all(){reads.push({sql,args});return{results:[]}},async run(){writes.push({sql,args});return{meta:{changes:1}}}}}}}}};
 const request=new Request("https://app.example/api/v2/printing-orders"+(method==="GET"?"?status=awaiting_proof":""),{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},...(method!=="GET"?{body:JSON.stringify(body)}:{})});
 const response=await({GET:onRequestGet,POST:onRequestPost,PATCH:onRequestPatch}[method])({request,env});return{response,writes,reads};
}
test("printing orders list is workspace scoped",async()=>{const{response,reads}=await invoke({method:"GET"});assert.equal(response.status,200);assert.ok(reads[0].sql.includes("workspace_id=?"));});
test("workspace membership required",async()=>{const{response,reads}=await invoke({method:"GET",workspace:false});assert.equal(response.status,403);assert.equal(reads.length,0);});
test("manager creates print order",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.ok(writes[0].sql.startsWith("INSERT INTO v2_printing_orders"));});
test("client must belong to workspace",async()=>{const{response,writes}=await invoke({client:false,body:{client_id:"foreign",print_type:"DTF",quantity:1}});assert.equal(response.status,404);assert.equal(writes.length,0);});
test("viewer cannot create print order",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("proof approval requires reference",async()=>{const{response,writes}=await invoke({method:"PATCH",body:{id:"p1",proof_status:"approved"}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("proof approval advances order to approved",async()=>{const{response,writes}=await invoke({method:"PATCH",body:{id:"p1",proof_status:"approved",proof_reference:"proof-v1.pdf"}});assert.equal(response.status,200);assert.ok(writes[0].sql.includes("UPDATE v2_printing_orders"));});
test("printing cannot start before proof approval",async()=>{const{response,writes}=await invoke({method:"PATCH",row:{proof_status:"pending",production_status:"awaiting_proof"},body:{id:"p1",production_status:"printing"}});assert.equal(response.status,409);assert.equal(writes.length,0);});
test("approved proof allows printing transition",async()=>{const{response,writes}=await invoke({method:"PATCH",row:{proof_status:"approved",production_status:"approved"},body:{id:"p1",production_status:"printing"}});assert.equal(response.status,200);assert.ok(writes[0].sql.includes("UPDATE v2_printing_orders"));});
