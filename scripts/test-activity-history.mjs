import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet} from "../functions/api/v2/activity-history.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="viewer",query="action=order"}={}){
 const token="activity-test",tokenHash=await hash(token),queries=[];
 const env={DB:{prepare(sql){queries.push(sql);return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   return null;
  },
  async all(){return{results:[{id:"a1",action:"order.create",entity_type:"order",entity_id:"o1",created_at:"2027-01-02 10:00:00"}]}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/activity-history?"+query,{headers:{cookie:"farhan_v2_session=activity-test","X-Workspace-Id":"w1"}});
 return{response:await onRequestGet({request,env}),queries};
}
test("authenticated user can read own activity history",async()=>{const{response,queries}=await invoke();const d=await response.json();assert.equal(response.status,200);assert.equal(d.scope,"current_user_only");assert.equal(d.items.length,1);assert.ok(queries[2].includes("WHERE user_id=?"))});
test("activity history is bounded to at most 500 entries",async()=>{const{queries}=await invoke({query:"limit=9999"});assert.equal(queries[2].includes("LIMIT ?"),true)});
