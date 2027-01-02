import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet} from "../functions/api/v2/audit-log.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager"}={}){
 const token="audit-viewer-test",tokenHash=await hash(token),calls=[];
 const env={DB:{prepare(sql){return{bind(...args){return{async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};return null},async all(){calls.push({sql,args});return{results:[{id:"log1",action:"order.create",entity_type:"order",actor_email:"owner@example.test"}]}}}}}}};
 const request=new Request("https://app.example/api/v2/audit-log?action=order&limit=20",{headers:{cookie:"farhan_v2_session=audit-viewer-test","X-Workspace-Id":"w1"}});
 return{response:await onRequestGet({request,env}),calls};
}
test("manager can read workspace audit log",async()=>{const{response,calls}=await invoke();assert.equal(response.status,200);assert.equal(calls.length,1);assert.match(calls[0].sql,/v2_audit_log/);assert.deepEqual(calls[0].args,["w1","%order%",20])});
test("viewer cannot read audit log",async()=>{const{response,calls}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(calls.length,0)});
