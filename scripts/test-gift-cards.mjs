import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as issue} from "../functions/api/v2/gift-cards.js";
import {onRequestPost as redeem} from "../functions/api/v2/gift-card-redemptions.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",customer=true,mode="issue",payload={amount:500}}={}){
 const token="gift-card-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_customers WHERE id=?"))return customer?{id:"c1"}:null;
   if(sql.includes("FROM v2_gift_cards WHERE workspace_id=? AND code_hash=?"))return{id:"g1",balance:500,status:"active",expires_at:null};
   if(sql.includes("SELECT balance,status FROM v2_gift_cards"))return{balance:300,status:"active"};
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/"+(mode==="issue"?"gift-cards":"gift-card-redemptions"),{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=gift-card-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await(mode==="issue"?issue:redeem)({request,env}),writes};
}
test("manager can issue a gift card and receives its one-time code",async()=>{const{response,writes}=await invoke();const d=await response.json();assert.equal(response.status,201);assert.match(d.code,/^ROYAL-[A-F0-9]{32}$/);assert.match(writes[0].sql,/INSERT INTO v2_gift_cards/)});
test("viewer cannot issue a gift card",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("gift card amount must be positive",async()=>{const{response,writes}=await invoke({payload:{amount:0}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("customer from another workspace is rejected",async()=>{const{response,writes}=await invoke({customer:false,payload:{amount:500,customerId:"c1"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("manager can redeem an active gift card",async()=>{const{response,writes}=await invoke({mode:"redeem",payload:{code:"ROYAL-ABCDEF",amount:200}});const d=await response.json();assert.equal(response.status,201);assert.equal(d.balance,300);assert.match(writes[0].sql,/INSERT INTO v2_gift_card_transactions/)});
test("gift card redemption amount must be positive",async()=>{const{response,writes}=await invoke({mode:"redeem",payload:{code:"ROYAL-ABCDEF",amount:-1}});assert.equal(response.status,400);assert.equal(writes.length,0)});
