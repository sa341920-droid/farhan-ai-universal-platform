import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost,onRequestPatch} from "../functions/api/v2/leads.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({method="POST",role="manager",workspace=true,lead=true,body={name:"New prospect"},url="https://platform.example/api/v2/leads"}={}){
 const token="lead-pipeline-test",tokenHash=await hash(token),writes=[],reads=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"user-1",email:"owner@example.test",display_name:"Owner",role:"owner"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return workspace?{id:"workspace-1",name:"Workspace",slug:"workspace",role}:null;if(sql.startsWith("SELECT id FROM v2_leads WHERE id=? AND workspace_id=?"))return lead?{id:args[0]}:null;throw Error("Unexpected first query: "+sql)},
  async all(){reads.push({sql,args});return{results:[]}},async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request(url,{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},...(method!=="GET"?{body:JSON.stringify(body)}:{})});
 const response=await ({GET:onRequestGet,POST:onRequestPost,PATCH:onRequestPatch}[method])({request,env});return{response,writes,reads};
}
test("lead list is workspace scoped",async()=>{const{response,reads}=await invoke({method:"GET"});assert.equal(response.status,200);assert.match(reads[0].sql,/workspace_id=\?/);});
test("non-member cannot read leads",async()=>{const{response,reads}=await invoke({method:"GET",workspace:false});assert.equal(response.status,403);assert.equal(reads.length,0);});
test("manager can create lead",async()=>{const{response,writes}=await invoke({body:{name:"Prospect",email:"lead@example.test",estimated_value:10000}});assert.equal(response.status,201);assert.ok(writes.some(x=>x.sql.startsWith("INSERT INTO v2_leads")));});
test("viewer cannot create lead",async()=>{const{response,writes}=await invoke({role:"viewer",body:{name:"No"}});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("lead rejects invalid email",async()=>{const{response,writes}=await invoke({body:{name:"Bad",email:"not-an-email"}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("lead rejects invalid stage and negative estimated value",async()=>{for(const body of [{name:"Bad",status:"admin"},{name:"Bad",estimated_value:-1}]){const{response,writes}=await invoke({body});assert.equal(response.status,400);assert.equal(writes.length,0)}});
test("lead update requires record in active workspace",async()=>{const{response,writes}=await invoke({method:"PATCH",lead:false,body:{id:"foreign-lead",status:"won"}});assert.equal(response.status,404);assert.equal(writes.length,0);});
test("manager can update lead stage",async()=>{const{response,writes}=await invoke({method:"PATCH",body:{id:"lead-1",status:"qualified"}});assert.equal(response.status,200);assert.match(writes[0].sql,/WHERE id=\? AND workspace_id=\?/);});
test("invalid lead stage rejected",async()=>{const{response,writes}=await invoke({method:"PATCH",body:{id:"lead-1",status:"admin"}});assert.equal(response.status,400);assert.equal(writes.length,0);});
