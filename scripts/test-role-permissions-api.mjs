import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost} from "../functions/api/v2/role-permissions.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="owner",authenticated=true,method="POST",payload={role:"viewer",permission_key:"orders.write",allowed:true}}={}){
 const token="role-permissions-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return authenticated&&args[0]===tokenHash?{id:"u1",email:"owner@example.test",role:"owner"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   return null;
  },
  async all(){return{results:[{role:"viewer",permission_key:"orders.write",allowed:1,updated_at:"2027-01-02"}]};},
  async run(){writes.push({sql,args});return{meta:{changes:1}};}
 }}}}}};
 const request=new Request("https://app.example/api/v2/role-permissions",{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session=role-permissions-test","X-Workspace-Id":"w1"},body:method==="POST"?JSON.stringify(payload):undefined});
 return{response:await(method==="GET"?onRequestGet:onRequestPost)({request,env}),writes};
}
test("owner can set a workspace role permission override",async()=>{const{response,writes}=await invoke();const d=await response.json();assert.equal(response.status,200);assert.equal(d.allowed,true);assert.match(writes[0].sql,/INSERT INTO v2_workspace_role_permissions/);});
test("admin can read permission overrides",async()=>{const{response}=await invoke({role:"admin",method:"GET"});const d=await response.json();assert.equal(response.status,200);assert.equal(d.overrides[0].allowed,true);});
test("admin cannot change role permission overrides",async()=>{const{response,writes}=await invoke({role:"admin"});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("manager cannot read permission matrix",async()=>{const{response}=await invoke({role:"manager",method:"GET"});assert.equal(response.status,403);});
test("invalid role or permission is rejected",async()=>{const{response,writes}=await invoke({payload:{role:"owner",permission_key:"orders.write",allowed:true}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("unauthenticated permission update is rejected",async()=>{const{response,writes}=await invoke({authenticated:false});assert.equal(response.status,401);assert.equal(writes.length,0);});
