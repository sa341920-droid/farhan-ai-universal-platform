import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet} from "../functions/api/v2/audit-log.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="owner",authenticated=true,url="https://app.example/api/v2/audit-log"}={}){
 const token="audit-viewer-test",tokenHash=await hash(token),calls=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return authenticated&&args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};throw new Error("Unexpected query "+sql)},
  async all(){calls.push({sql,args});return{results:[{id:"log1",user_id:"u1",action:"order.create",entity_type:"order",entity_id:"o1",created_at:"2027-01-02"}]}}
 }}}}}};
 const request=new Request(url,{headers:{cookie:"farhan_v2_session=audit-viewer-test","X-Workspace-Id":"w1"}});
 return{response:await onRequestGet({request,env}),calls};
}
test("owner can read workspace-scoped audit log",async()=>{const{response,calls}=await invoke();const d=await response.json();assert.equal(response.status,200);assert.equal(d.events[0].action,"order.create");assert.equal(calls.length,1);assert.match(calls[0].sql,/v2_workspace_audit_log/);assert.deepEqual(calls[0].args,["w1",50,0]);});
test("admin can read workspace audit log",async()=>{const{response}=await invoke({role:"admin"});assert.equal(response.status,200)});
test("manager cannot read audit log",async()=>{const{response,calls}=await invoke({role:"manager"});assert.equal(response.status,403);assert.equal(calls.length,0)});
test("viewer cannot read audit log",async()=>{const{response,calls}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(calls.length,0)});
test("unauthenticated request is rejected",async()=>{const{response,calls}=await invoke({authenticated:false});assert.equal(response.status,401);assert.equal(calls.length,0)});
test("pagination is bounded",async()=>{const{response,calls}=await invoke({url:"https://app.example/api/v2/audit-log?limit=999&offset=999999"});const d=await response.json();assert.equal(d.page.limit,100);assert.equal(d.page.offset,5000);assert.deepEqual(calls[0].args,["w1",100,5000])});
