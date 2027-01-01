import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost,onRequestPatch} from "../functions/api/v2/finance/transactions.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;

async function invoke({method="POST",role="manager",channelExists=true,financeRow={id:"finance-1",payment_status:"received",verified:0},body={}}={}){
 const token="finance-route-test",tokenHash=await hash(token),writes=[],reads=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u")){assert.equal(args[0],tokenHash);return{id:"user-1",email:"owner@example.test",display_name:"Owner",role:"owner"}}
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return role?{id:"workspace-1",role}:null;
   if(sql.includes("SELECT id FROM v2_channels WHERE id=? AND workspace_id=?"))return channelExists&&args[0]==="channel-1"&&args[1]==="workspace-1"?{id:"channel-1"}:null;
   if(sql.includes("SELECT id,payment_status,verified FROM v2_financial_transactions"))return financeRow;
   throw Error("Unexpected first query: "+sql);
  },
  async all(){reads.push({sql,args});if(sql.includes("GROUP BY currency"))return{results:[{currency:"PKR",actual_income:100,actual_expenses:20,expected_income:50,pending_expenses:10},{currency:"USD",actual_income:5,actual_expenses:1,expected_income:0,pending_expenses:0}]};return{results:[]}},
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const url="https://platform.example/api/v2/finance/transactions";
 const request=new Request(url,{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},...(method!=="GET"?{body:JSON.stringify(body)}:{})});
 const handler={GET:onRequestGet,POST:onRequestPost,PATCH:onRequestPatch}[method];
 const response=await handler({request,env});
 return{response,writes,reads};
}
const income={direction:"income",source:"youtube",gross_amount:1000,platform_fee:100,processing_fee:20,refunds:30,taxes:50,currency:"PKR",payment_status:"received",payout_status:"paid",channel_id:"channel-1"};

test("manager can create an unverified income record with calculated net",async()=>{
 const{response,writes}=await invoke({body:income});assert.equal(response.status,201);
 const payload=await response.json();assert.equal(payload.net_amount,800);assert.equal(payload.verified,false);
 const insert=writes.find(x=>x.sql.startsWith("INSERT INTO v2_financial_transactions"));assert.ok(insert);assert.equal(insert.args[13],800);
});
test("viewer cannot create financial records",async()=>{
 const{response,writes}=await invoke({role:"viewer",body:income});assert.equal(response.status,403);assert.equal(writes.length,0);
});
test("channel from another workspace is rejected",async()=>{
 const{response,writes}=await invoke({channelExists:false,body:income});assert.equal(response.status,403);assert.equal(writes.some(x=>x.sql.startsWith("INSERT INTO")),false);
});
test("refunds greater than gross are rejected",async()=>{
 const{response,writes}=await invoke({body:{...income,refunds:1001}});assert.equal(response.status,400);assert.equal(writes.length,0);
});
test("fees, refunds and taxes cannot exceed gross income",async()=>{
 const{response,writes}=await invoke({body:{...income,platform_fee:900,processing_fee:100,refunds:30,taxes:50}});assert.equal(response.status,400);assert.equal(writes.length,0);
});
test("invalid currency is rejected",async()=>{
 const{response,writes}=await invoke({body:{...income,currency:"PAKISTAN"}});assert.equal(response.status,400);assert.equal(writes.length,0);
});
test("expense records use gross as total cost and reject income-only deductions",async()=>{
 const valid=await invoke({body:{direction:"expense",source:"software",gross_amount:250,currency:"PKR",payment_status:"paid"}});
 assert.equal(valid.response.status,201);
 const invalid=await invoke({body:{direction:"expense",source:"software",gross_amount:250,platform_fee:10}});
 assert.equal(invalid.response.status,400);
});
test("verification requires a reference and received/paid state",async()=>{
 const missing=await invoke({method:"PATCH",body:{id:"finance-1",verified:true}});
 assert.equal(missing.response.status,400);
 const pending=await invoke({method:"PATCH",financeRow:{...{id:"finance-1",payment_status:"pending",verified:0}},body:{id:"finance-1",verified:true,reference_code:"BANK-123"}});
 assert.equal(pending.response.status,400);
});
test("received transaction can be verified only with evidence reference",async()=>{
 const{response,writes}=await invoke({method:"PATCH",body:{id:"finance-1",verified:true,reference_code:"BANK-123"}});
 assert.equal(response.status,200);assert.ok(writes.some(x=>x.sql.startsWith("UPDATE v2_financial_transactions SET verified=1")));
});
test("changing payment status resets verification",async()=>{
 const{response,writes}=await invoke({method:"PATCH",body:{id:"finance-1",payment_status:"pending"}});
 assert.equal(response.status,200);const update=writes.find(x=>x.sql.startsWith("UPDATE v2_financial_transactions SET payment_status"));
 assert.ok(update);assert.match(update.sql,/verified=0/);
});
test("finance summary keeps currencies separate",async()=>{
 const{response}=await invoke({method:"GET"});assert.equal(response.status,200);
 const payload=await response.json();assert.equal(payload.summary.byCurrency.length,2);
 assert.equal(payload.summary.byCurrency[0].actualNet,80);
 assert.equal(payload.summary.byCurrency[1].actualNet,4);
});
test("non-member cannot read another workspace finance records",async()=>{
 const{response,reads}=await invoke({method:"GET",role:null});assert.equal(response.status,403);assert.equal(reads.length,0);
});
