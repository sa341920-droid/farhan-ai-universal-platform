import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost,onRequestPatch} from "../functions/api/v2/supplier-ledger.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({method="POST",role="manager",workspace=true,supplier=true,row={id:"entry-1",status:"pending"},changes=1,body={supplier_id:"sup-1",entry_type:"bill",amount:500,currency:"PKR",transaction_date:"2027-01-02"}}={}){
 const token="supplier-ledger-test",tokenHash=await hash(token),writes=[],reads=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
 async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test",role:"owner"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return workspace?{id:"w1",name:"Workspace",slug:"w",role}:null;if(sql.startsWith("SELECT id,status FROM v2_suppliers"))return supplier?{id:args[0],status:"active"}:null;if(sql.startsWith("SELECT id,status FROM v2_supplier_ledger_entries"))return row;throw Error("Unexpected first query: "+sql)},
 async all(){reads.push({sql,args});return{results:[]}},
 async run(){writes.push({sql,args});return{meta:{changes}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/supplier-ledger"+(method==="GET"?"?supplier_id=sup-1":""),{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},...(method!=="GET"?{body:JSON.stringify(body)}:{})});
 const response=await({GET:onRequestGet,POST:onRequestPost,PATCH:onRequestPatch}[method])({request,env});return{response,writes,reads};
}
test("supplier ledger list is workspace scoped",async()=>{const{response,reads}=await invoke({method:"GET"});assert.equal(response.status,200);assert.match(reads[0].sql,/l.workspace_id=\?/);});
test("workspace membership required",async()=>{const{response,reads}=await invoke({method:"GET",workspace:false});assert.equal(response.status,403);assert.equal(reads.length,0);});
test("manager records a pending supplier bill",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.ok(writes[0].sql.startsWith("INSERT INTO v2_supplier_ledger_entries"));assert.ok((await response.json()).status==="pending");});
test("supplier must belong to workspace",async()=>{const{response,writes}=await invoke({supplier:false});assert.equal(response.status,404);assert.equal(writes.length,0);});
test("viewer cannot create supplier ledger entry",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("invalid amount, currency, type and date rejected",async()=>{for(const body of [{supplier_id:"sup-1",entry_type:"bill",amount:0,currency:"PKR",transaction_date:"2027-01-02"},{supplier_id:"sup-1",entry_type:"bill",amount:2,currency:"PK",transaction_date:"2027-01-02"},{supplier_id:"sup-1",entry_type:"other",amount:2,currency:"PKR",transaction_date:"2027-01-02"},{supplier_id:"sup-1",entry_type:"bill",amount:2,currency:"PKR",transaction_date:"2027-02-30"}]){const{response,writes}=await invoke({body});assert.equal(response.status,400);assert.equal(writes.length,0)}});
test("only pending ledger entries can be verified",async()=>{const{response,writes}=await invoke({method:"PATCH",body:{id:"entry-1",status:"verified",reference_code:"PAY-001"}});assert.equal(response.status,200);assert.match(writes[0].sql,/status='pending'/);});
test("verification requires evidence reference",async()=>{const{response,writes}=await invoke({method:"PATCH",body:{id:"entry-1",status:"verified"}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("reviewed entries cannot be changed again",async()=>{const{response,writes}=await invoke({method:"PATCH",row:{id:"entry-1",status:"verified"},body:{id:"entry-1",status:"rejected"}});assert.equal(response.status,409);assert.equal(writes.length,0);});
