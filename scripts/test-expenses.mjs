import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost,onRequestPatch} from "../functions/api/v2/expenses.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({method="POST",role="manager",workspace=true,row={status:"draft",created_by:"u1"},changes=1,body={category:"Rent",description:"Shop rent",amount:10000,tax_amount:0,currency:"PKR",incurred_date:"2027-01-02"}}={}){
 const token="expense-test",tokenHash=await hash(token),writes=[],reads=[];
 const env={DB:{prepare(sql){return{bind(...args){return{sql,args,async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test",role:"owner"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return workspace?{id:"w1",name:"Workspace",slug:"w",role}:null;if(sql.startsWith("SELECT status,created_by FROM v2_expenses"))return row;throw Error("Unexpected first query: "+sql)},async all(){reads.push({sql,args});return{results:[]}},async run(){writes.push({sql,args});return{meta:{changes}}}}}}}}};
 const request=new Request("https://app.example/api/v2/expenses"+(method==="GET"?"?status=paid":""),{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},...(method!=="GET"?{body:JSON.stringify(body)}:{})});
 const response=await({GET:onRequestGet,POST:onRequestPost,PATCH:onRequestPatch}[method])({request,env});return{response,writes,reads};
}
test("expense list and summaries are workspace scoped",async()=>{const{response,reads}=await invoke({method:"GET"});assert.equal(response.status,200);assert.ok(reads.every(x=>x.sql.includes("workspace_id=?")));});
test("workspace membership required",async()=>{const{response,reads}=await invoke({method:"GET",workspace:false});assert.equal(response.status,403);assert.equal(reads.length,0);});
test("workspace editor can create expense draft",async()=>{const{response,writes}=await invoke({role:"editor"});assert.equal(response.status,201);assert.ok(writes[0].sql.startsWith("INSERT INTO v2_expenses"));});
test("invalid amount and date rejected",async()=>{for(const body of [{category:"Rent",description:"x",amount:0,incurred_date:"2027-01-02"},{category:"Rent",description:"x",amount:1,incurred_date:"2027-02-30"}]){const{response,writes}=await invoke({body});assert.equal(response.status,400);assert.equal(writes.length,0)}});
test("creator can submit draft expense",async()=>{const{response,writes}=await invoke({method:"PATCH",body:{id:"e1",status:"submitted"}});assert.equal(response.status,200);assert.ok(writes[0].sql.includes("UPDATE v2_expenses"));});
test("manager approves submitted expense",async()=>{const{response,writes}=await invoke({method:"PATCH",row:{status:"submitted",created_by:"u2"},body:{id:"e1",status:"approved"}});assert.equal(response.status,200);assert.equal(writes.length,1);});
test("viewer cannot approve expense",async()=>{const{response,writes}=await invoke({method:"PATCH",role:"viewer",row:{status:"submitted",created_by:"u2"},body:{id:"e1",status:"approved"}});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("paid status requires payment reference",async()=>{const{response,writes}=await invoke({method:"PATCH",row:{status:"approved",created_by:"u1"},body:{id:"e1",status:"paid"}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("paid status requires manual reference and records verifier",async()=>{const{response,writes}=await invoke({method:"PATCH",row:{status:"approved",created_by:"u1"},body:{id:"e1",status:"paid",payment_reference:"JZ-123"}});assert.equal(response.status,200);assert.ok(writes[0].sql.includes("verified_at"));});
