import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet} from "../functions/api/v2/business-reports.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({workspace=true,url="https://app.example/api/v2/business-reports?from=2027-01-01&to=2027-01-31"}={}){const token="reports-test",tokenHash=await hash(token),queries=[];const env={DB:{prepare(sql){return{bind(...args){return{async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test",role:"owner"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return workspace?{id:"w1",name:"Workspace",slug:"w",role:"viewer"}:null;throw Error("Unexpected first query")},async all(){queries.push({sql,args});return{results:[]}}}}}}};const request=new Request(url,{headers:{cookie:"farhan_v2_session="+token}});const response=await onRequestGet({request,env});return{response,queries}}
test("reports query every data source with active workspace and date range",async()=>{const{response,queries}=await invoke();assert.equal(response.status,200);assert.equal(queries.length,7);assert.ok(queries.every(x=>x.args[0]==="w1"&&x.args[1]==="2027-01-01"&&x.args[2]==="2027-01-31"));});
test("read-only report is available to workspace viewers",async()=>{const{response}=await invoke();assert.equal(response.status,200);});
test("workspace membership is required",async()=>{const{response,queries}=await invoke({workspace:false});assert.equal(response.status,403);assert.equal(queries.length,0);});
test("invalid date format rejected before database reads",async()=>{const{response,queries}=await invoke({url:"https://app.example/api/v2/business-reports?from=01-01-2027&to=2027-01-31"});assert.equal(response.status,400);assert.equal(queries.length,0);});
test("reversed date range rejected",async()=>{const{response,queries}=await invoke({url:"https://app.example/api/v2/business-reports?from=2027-02-01&to=2027-01-01"});assert.equal(response.status,400);assert.equal(queries.length,0);});
