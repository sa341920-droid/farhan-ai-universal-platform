import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet,onRequestPost} from "../functions/api/v2/subtitle-generator.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",member=true,payload={title:"Intro subtitles",transcript:"Welcome to the channel. Today we learn about printing.",language:"English",wordsPerCaption:5},method="POST"}={}){const token="subtitle-test",th=await hash(token),writes=[],queries=[];const env={DB:{prepare(sql){return{bind(...args){return{async first(){if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===th?{id:"u1"}:null;if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return member?{id:"w1",role}:null;return null},async all(){queries.push({sql,args});return{results:[]}},async run(){writes.push({sql,args});return{meta:{changes:1}}}}}}}}};const request=new Request("https://app.example/api/v2/subtitle-generator",{method,headers:{cookie:"farhan_v2_session=subtitle-test","content-type":"application/json","X-Workspace-Id":"w1"},...(method==="POST"?{body:JSON.stringify(payload)}:{})});return{response:await(method==="GET"?onRequestGet({request,env}):onRequestPost({request,env})),writes,queries}}
test("manager generates and saves SRT cues",async()=>{const{response,writes}=await invoke();const d=await response.json();assert.equal(response.status,201);assert.equal(d.cues.length,3);assert.match(d.srt,/00:00:00,000 -->/);assert.match(writes[0].sql,/INSERT INTO v2_subtitle_projects/)});
test("viewer cannot generate subtitles",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("caption word limit enforced",async()=>{const{response,writes}=await invoke({payload:{title:"Bad",transcript:"words",wordsPerCaption:99}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("transcript required",async()=>{const{response,writes}=await invoke({payload:{title:"Missing transcript",transcript:""}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("history is workspace scoped",async()=>{const{response,queries}=await invoke({method:"GET"});assert.equal(response.status,200);assert.deepEqual(queries[0].args,["w1"])});
