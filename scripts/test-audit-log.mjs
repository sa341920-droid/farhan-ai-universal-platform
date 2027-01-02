import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet} from "../functions/api/v2/audit-log.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="owner",authenticated=true,url="https://app.example/api/v2/audit-log"}={}){
 const token="audit-log-test",tokenHash=await hash(token);let query="",args=[];
 const env={DB:{prepare(sql){query=sql;return{bind(...values){args=values;return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return authenticated&&values[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   throw new Error("Unexpected query "+sql);
  },
  async all(){return{results:[{id:"e1",user_id:"u1",action:"order_created",entity_type:"order",entity_id:"o1",created_at:"2027-01-02 10:00:00"}]}}
 }}}}}};
 const request=new Request(url,{headers:{cookie:"farhan_v2_session=audit-log-test","X-Workspace-Id":"w1"}});
 const response=await onRequestGet({request,env});return{response,query,args};
}
test("owner can read workspace-scoped audit events",async()=>{const{response,query,args}=await invoke();const d=await response.json();assert.equal(response.status,200);assert.equal(d.events[0].action,"order_created");assert.match(query,/workspace_id=\?/);assert.equal(args[0],"w1");});
test("admin can read workspace-scoped audit events",async()=>{const{response}=await invoke({role:"admin"});assert.equal(response.status,200);});
test("viewer cannot read audit events",async()=>{const{response}=await invoke({role:"viewer"});assert.equal(response.status,403);});
test("unauthenticated request is rejected",async()=>{const{response}=await invoke({authenticated:false});assert.equal(response.status,401);});
test("pagination is bounded",async()=>{const{response,args}=await invoke({url:"https://app.example/api/v2/audit-log?limit=999&offset=999999"});const d=await response.json();assert.equal(d.page.limit,100);assert.equal(d.page.offset,5000);assert.equal(args.at(-2),100);assert.equal(args.at(-1),5000);});
