import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet} from "../functions/api/v2/channel-portfolio.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({member=true,rows=[{platform:"youtube",connection_status:"connected",monetization_status:"eligible",total:2},{platform:"instagram",connection_status:"not_connected",monetization_status:"unknown",total:1},{platform:"youtube",connection_status:"expired",monetization_status:"eligible",total:1}]}={}){
 const token="portfolio-test-session",tokenHash=await hash(token),queries=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u")){assert.equal(args[0],tokenHash);return{id:"user-1",email:"owner@example.test",display_name:"Owner",role:"owner"}}if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return member?{role:"viewer",status:"active"}:null;throw Error("Unexpected first query "+sql)},
  async all(){queries.push({sql,args});return{results:rows}}
 }}}}}};
 const request=new Request("https://platform.example/api/v2/channel-portfolio?workspaceId=workspace-1",{headers:{cookie:"farhan_v2_session="+token}});
 return{response:await onRequestGet({request,env}),queries};
}
test("workspace member receives channel portfolio counts from saved records",async()=>{
 const {response,queries}=await invoke();const data=await response.json();
 assert.equal(response.status,200);assert.equal(data.summary.total,4);assert.equal(data.summary.connected,2);assert.equal(data.summary.notConnected,1);assert.equal(data.summary.errors,1);assert.deepEqual(data.summary.byPlatform,{youtube:3,instagram:1});assert.equal(queries.length,1);assert.deepEqual(queries[0].args,["workspace-1"]);
});
test("non-member cannot read portfolio aggregates",async()=>{
 const {response,queries}=await invoke({member:false});assert.equal(response.status,403);assert.equal(queries.length,0);
});
