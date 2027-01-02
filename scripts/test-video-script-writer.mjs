import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost} from "../functions/api/v2/video-script-writer.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",member=true,payload={topic:"Product photography",audience:"small business owners",keyPoints:"Lighting\nBackground\nCamera settings",minutes:5,tone:"educational",platform:"youtube",language:"Roman Urdu",cta:"Subscribe"},method="POST"}={}){const token="script-test",th=await hash(token),writes=[],queries=[];const env={DB:{prepare(sql){return{bind(...args){return{async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===th?{id:"u1"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return member?{id:"w1",role}:null;return null},async all(){queries.push({sql,args});return{results:[]}},async run(){writes.push({sql,args});return{meta:{changes:1}}}}}}}}};const request=new Request("https://app.example/api/v2/video-script-writer",{method,headers:{cookie:"farhan_v2_session=script-test","content-type":"application/json","X-Workspace-Id":"w1"},...(method==="POST"?{body:JSON.stringify(payload)}:{})});return{response:await(method==="GET"?onRequestGet({request,env}):onRequestPost({request,env})),writes,queries}}
test("manager creates structured script",async()=>{const{response,writes}=await invoke();const d=await response.json();assert.equal(response.status,201);assert.equal(d.script.sections.length,5);assert.match(writes[0].sql,/INSERT INTO v2_video_scripts/)});
test("viewer cannot create script",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("duration range enforced",async()=>{const{response,writes}=await invoke({payload:{topic:"T",audience:"A",keyPoints:"Point",minutes:0}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("topic and key points required",async()=>{const{response,writes}=await invoke({payload:{topic:"",audience:"A",keyPoints:""}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("history is workspace scoped",async()=>{const{response,queries}=await invoke({method:"GET"});assert.equal(response.status,200);assert.deepEqual(queries[0].args,["w1"])});
