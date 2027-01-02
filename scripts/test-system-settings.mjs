import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPut} from "../functions/api/v2/system-settings.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="owner",authenticated=true,method="PUT",payload={settings:{language:"ur",timezone:"Asia/Karachi",notifications:{email:false}}}}={}){
 const token="system-settings-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return authenticated&&args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};return null;},
  async all(){return{results:[{setting_key:"language",setting_value_json:'"ur"',updated_at:"2027-01-02"}]};},
  async run(){writes.push({sql,args});return{meta:{changes:1}};}
 }}}},async batch(statements){writes.push(...statements.map(s=>({sql:s.sql,args:s.args})));return[];}}};
 const request=new Request("https://app.example/api/v2/system-settings",{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session=system-settings-test","X-Workspace-Id":"w1"},body:method==="PUT"?JSON.stringify(payload):undefined});
 return{response:await(method==="GET"?onRequestGet:onRequestPut)({request,env}),writes};
}
test("owner can update workspace settings",async()=>{const{response,writes}=await invoke();const d=await response.json();assert.equal(response.status,200);assert.equal(d.updated,3);assert.equal(writes.length,4);});
test("admin can update workspace settings",async()=>{const{response}=await invoke({role:"admin"});assert.equal(response.status,200);});
test("manager cannot update workspace settings",async()=>{const{response,writes}=await invoke({role:"manager"});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("unauthenticated settings update is rejected",async()=>{const{response,writes}=await invoke({authenticated:false});assert.equal(response.status,401);assert.equal(writes.length,0);});
test("invalid setting key is rejected",async()=>{const{response,writes}=await invoke({payload:{settings:{"Bad Key":true}}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("empty settings object is rejected",async()=>{const{response,writes}=await invoke({payload:{settings:{}}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("GET returns parsed workspace settings",async()=>{const{response}=await invoke({method:"GET"});const d=await response.json();assert.equal(response.status,200);assert.equal(d.settings.language,"ur");});
