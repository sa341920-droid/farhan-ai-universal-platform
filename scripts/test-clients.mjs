import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost,onRequestPatch} from "../functions/api/v2/clients.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({method="POST",role="manager",workspace=true,clientExists=true,body={name:"Test Client"},url}={}){
 const token="client-crm-test-session",tokenHash=await hash(token),writes=[],reads=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u")){assert.equal(args[0],tokenHash);return{id:"user-1",email:"owner@example.test",display_name:"Owner",role:"owner"}}
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return workspace?{id:"workspace-1",name:"Workspace",slug:"workspace",role}:null;
   if(sql.startsWith("SELECT id FROM v2_clients WHERE id=? AND workspace_id=?"))return clientExists&&args[0]==="client-1"&&args[1]==="workspace-1"?{id:"client-1"}:null;
   throw Error("Unexpected first query: "+sql);
  },
  async all(){reads.push({sql,args});return{results:[{id:"client-1",name:"Test Client",status:"prospect"}]}},
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request(url||"https://platform.example/api/v2/clients",{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},...(method!=="GET"?{body:JSON.stringify(body)}:{})});
 const handler={GET:onRequestGet,POST:onRequestPost,PATCH:onRequestPatch}[method];
 const response=await handler({request,env});return{response,writes,reads};
}
test("client list is workspace scoped",async()=>{const{response,reads}=await invoke({method:"GET"});assert.equal(response.status,200);assert.equal((await response.json()).items.length,1);assert.match(reads[0].sql,/workspace_id=\?/);});
test("non-member cannot list clients",async()=>{const{response,reads}=await invoke({method:"GET",workspace:false});assert.equal(response.status,403);assert.equal(reads.length,0);});
test("manager can create client record",async()=>{const{response,writes}=await invoke({body:{name:"Acme Contact",email:"client@example.test",status:"active"}});assert.equal(response.status,201);assert.ok(writes.some(x=>x.sql.startsWith("INSERT INTO v2_clients")));});
test("viewer cannot create clients",async()=>{const{response,writes}=await invoke({role:"viewer",body:{name:"No Write"}});assert.equal(response.status,403);assert.equal(writes.some(x=>x.sql.startsWith("INSERT INTO v2_clients")),false);});
test("invalid email is rejected",async()=>{const{response,writes}=await invoke({body:{name:"Acme",email:"not-an-email"}});assert.equal(response.status,400);assert.equal(writes.some(x=>x.sql.startsWith("INSERT INTO v2_clients")),false);});
test("empty client name is rejected",async()=>{const{response,writes}=await invoke({body:{name:"  "}});assert.equal(response.status,400);assert.equal(writes.some(x=>x.sql.startsWith("INSERT INTO v2_clients")),false);});
test("client update requires an existing client in active workspace",async()=>{const{response,writes}=await invoke({method:"PATCH",clientExists:false,body:{id:"client-1",name:"Updated"}});assert.equal(response.status,404);assert.equal(writes.some(x=>x.sql.startsWith("UPDATE v2_clients")),false);});
test("manager can update client status",async()=>{const{response,writes}=await invoke({method:"PATCH",body:{id:"client-1",status:"paused"}});assert.equal(response.status,200);assert.ok(writes.some(x=>x.sql.startsWith("UPDATE v2_clients")));});
test("invalid client status is rejected",async()=>{const{response,writes}=await invoke({method:"PATCH",body:{id:"client-1",status:"hacked"}});assert.equal(response.status,400);assert.equal(writes.some(x=>x.sql.startsWith("UPDATE v2_clients")),false);});
