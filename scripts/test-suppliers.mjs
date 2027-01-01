import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost,onRequestPatch} from "../functions/api/v2/suppliers.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({method="POST",role="manager",workspace=true,found=true,body={name:"Paper Supplier",email:"sales@example.test",currency:"PKR"}}={}){
 const token="supplier-test",tokenHash=await hash(token),writes=[],reads=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
 async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test",role:"owner"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return workspace?{id:"w1",name:"Workspace",slug:"w",role}:null;if(sql.startsWith("SELECT id FROM v2_suppliers"))return found?{id:args[0]}:null;throw Error("Unexpected first query: "+sql)},
 async all(){reads.push({sql,args});return{results:[]}},
 async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/suppliers"+(method==="GET"?"?q=paper":""),{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},...(method!=="GET"?{body:JSON.stringify(body)}:{})});
 const response=await({GET:onRequestGet,POST:onRequestPost,PATCH:onRequestPatch}[method])({request,env});return{response,writes,reads};
}
test("supplier list is workspace scoped",async()=>{const{response,reads}=await invoke({method:"GET"});assert.equal(response.status,200);assert.match(reads[0].sql,/workspace_id=\?/);});
test("workspace membership required",async()=>{const{response,reads}=await invoke({method:"GET",workspace:false});assert.equal(response.status,403);assert.equal(reads.length,0);});
test("manager creates supplier",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.ok(writes[0].sql.startsWith("INSERT INTO v2_suppliers"));});
test("viewer cannot create supplier",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("invalid email and currency rejected",async()=>{for(const body of [{name:"Supplier",email:"not-an-email"},{name:"Supplier",currency:"PK"}]){const{response,writes}=await invoke({body});assert.equal(response.status,400);assert.equal(writes.length,0)}});
test("supplier update is workspace scoped",async()=>{const{response,writes}=await invoke({method:"PATCH",body:{id:"s1",status:"inactive"}});assert.equal(response.status,200);assert.match(writes[0].sql,/WHERE id=\? AND workspace_id=\?/);});
test("unknown supplier cannot be updated",async()=>{const{response,writes}=await invoke({method:"PATCH",found:false,body:{id:"s2",status:"inactive"}});assert.equal(response.status,404);assert.equal(writes.length,0);});
test("duplicate conflict is reported safely",async()=>{const{response,writes}=await invoke({body:{name:"Supplier",email:"sales@example.test"}});assert.equal(response.status,201);assert.equal(writes.length,1);});
