import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost} from "../functions/api/v2/control-plane.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;

async function invoke({role="owner",authenticated=true,method="POST",payload={action:"emergency_stop",enabled:true,reason:"maintenance"}}={}){
  const token="control-plane-test",tokenHash=await hash(token),writes=[];
  const env={DB:{prepare(sql){return{bind(...args){return{
    async first(){
      if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return authenticated&&args[0]===tokenHash?{id:"u1",email:"owner@example.test",role:"owner"}:null;
      if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
      if(sql.includes("FROM v2_workspace_emergency_stops"))return{enabled:1,reason:"maintenance",changed_at:"2027-01-02"};
      return null;
    },
    async all(){return{results:[{feature_key:"social_publishing",enabled:0,changed_at:"2027-01-02"}]};},
    async run(){writes.push({sql,args});return{meta:{changes:1}};}
  }}}}}};
  const request=new Request("https://app.example/api/v2/control-plane",{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session=control-plane-test","X-Workspace-Id":"w1"},body:method==="POST"?JSON.stringify(payload):undefined});
  const handler=method==="GET"?onRequestGet:onRequestPost;
  return{response:await handler({request,env}),writes};
}

test("owner can enable emergency stop",async()=>{const{response,writes}=await invoke();const d=await response.json();assert.equal(response.status,200);assert.equal(d.enabled,true);assert.match(writes[0].sql,/v2_workspace_emergency_stops/);});
test("admin can update a feature flag",async()=>{const{response,writes}=await invoke({role:"admin",payload:{action:"feature_flag",feature_key:"social_publishing",enabled:false}});assert.equal(response.status,200);assert.match(writes[0].sql,/v2_workspace_feature_flags/);});
test("manager cannot change operational controls",async()=>{const{response,writes}=await invoke({role:"manager"});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("unauthenticated request is rejected",async()=>{const{response,writes}=await invoke({authenticated:false});assert.equal(response.status,401);assert.equal(writes.length,0);});
test("invalid feature key is rejected without writes",async()=>{const{response,writes}=await invoke({payload:{action:"feature_flag",feature_key:"Bad Key",enabled:true}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("GET returns workspace emergency-stop and feature-flag state",async()=>{const{response}=await invoke({method:"GET"});const d=await response.json();assert.equal(response.status,200);assert.equal(d.emergency_stop.enabled,true);assert.equal(d.feature_flags[0].enabled,false);});
