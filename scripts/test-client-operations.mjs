import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet as getContracts,onRequestPost as createContract,onRequestPatch as updateContract} from "../functions/api/v2/contracts.js";
import {onRequestGet as getTickets,onRequestPost as createTicket,onRequestPatch as updateTicket} from "../functions/api/v2/support-tickets.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke(handler,{method="POST",role="manager",workspace=true,client=true,project=true,member=true,record=true,body={},url="https://platform.example/api/v2/contracts"}={}){
 const token="client-operations-test",tokenHash=await hash(token),writes=[],reads=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"user-1",email:"owner@example.test",display_name:"Owner",role:"owner"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return workspace?{id:"workspace-1",name:"Workspace",slug:"workspace",role}:null;
   if(sql.startsWith("SELECT id FROM v2_clients WHERE id=? AND workspace_id=?"))return client?{id:args[0]}:null;
   if(sql.startsWith("SELECT id FROM v2_client_projects WHERE id=? AND workspace_id=?"))return project?{id:args[0]}:null;
   if(sql.startsWith("SELECT user_id FROM v2_workspace_members WHERE user_id=?"))return member?{user_id:args[0]}:null;
   if(sql.startsWith("SELECT id FROM v2_client_contracts WHERE id=? AND workspace_id=?")||sql.startsWith("SELECT id FROM v2_support_tickets WHERE id=? AND workspace_id=?"))return record?{id:args[0]}:null;
   throw Error("Unexpected first query: "+sql);
  },async all(){reads.push({sql,args});return{results:[]}},async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request(url,{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},...(method!=="GET"?{body:JSON.stringify(body)}:{})});
 const response=await handler({request,env});return{response,writes,reads};
}
test("contract list is workspace scoped",async()=>{const{response,reads}=await invoke(getContracts,{method:"GET"});assert.equal(response.status,200);assert.match(reads[0].sql,/c.workspace_id=\?/);});
test("contract create requires client in workspace",async()=>{const{response,writes}=await invoke(createContract,{body:{client_id:"client-1",title:"Service Agreement",contract_value:25000}});assert.equal(response.status,201);assert.ok(writes.some(x=>x.sql.startsWith("INSERT INTO v2_client_contracts")));});
test("contract cannot link foreign client",async()=>{const{response,writes}=await invoke(createContract,{client:false,body:{client_id:"foreign",title:"No"}});assert.equal(response.status,404);assert.equal(writes.length,0);});
test("viewer cannot create contract",async()=>{const{response,writes}=await invoke(createContract,{role:"viewer",body:{client_id:"client-1",title:"No"}});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("contract rejects negative value and invalid currency",async()=>{for(const body of [{client_id:"client-1",title:"Bad",contract_value:-1},{client_id:"client-1",title:"Bad",currency:"USDD"}]){const{response,writes}=await invoke(createContract,{body});assert.equal(response.status,400);assert.equal(writes.length,0)}});
test("contract status update is workspace scoped",async()=>{const{response,writes}=await invoke(updateContract,{method:"PATCH",body:{id:"contract-1",status:"active"}});assert.equal(response.status,200);assert.match(writes[0].sql,/WHERE id=\? AND workspace_id=\?/);});
test("support ticket list is workspace scoped",async()=>{const{response,reads}=await invoke(getTickets,{method:"GET",url:"https://platform.example/api/v2/support-tickets"});assert.equal(response.status,200);assert.match(reads[0].sql,/t.workspace_id=\?/);});
test("manager can create support ticket",async()=>{const{response,writes}=await invoke(createTicket,{body:{client_id:"client-1",subject:"Order status",priority:"high"}});assert.equal(response.status,201);assert.ok(writes.some(x=>x.sql.startsWith("INSERT INTO v2_support_tickets")));});
test("support ticket rejects client outside workspace",async()=>{const{response,writes}=await invoke(createTicket,{client:false,body:{client_id:"foreign",subject:"No"}});assert.equal(response.status,404);assert.equal(writes.length,0);});
test("support ticket assignee must belong to workspace",async()=>{const{response,writes}=await invoke(createTicket,{member:false,body:{subject:"Assigned",assigned_to:"foreign-user"}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("invalid ticket status rejected",async()=>{const{response,writes}=await invoke(createTicket,{body:{subject:"Invalid",status:"admin"}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("viewer cannot update ticket",async()=>{const{response,writes}=await invoke(updateTicket,{method:"PATCH",role:"viewer",body:{id:"ticket-1",status:"closed"}});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("ticket status update is workspace scoped",async()=>{const{response,writes}=await invoke(updateTicket,{method:"PATCH",body:{id:"ticket-1",status:"resolved"}});assert.equal(response.status,200);assert.match(writes[0].sql,/WHERE id=\? AND workspace_id=\?/);});
