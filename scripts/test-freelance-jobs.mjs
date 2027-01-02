import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as createJob} from "../functions/api/v2/freelance-jobs.js";
import {onRequestPost as createApplication} from "../functions/api/v2/freelance-applications.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",job=true,mode="job",payload={title:"Logo Designer",description:"Design a logo",budgetMin:5000,budgetMax:15000,skills:["design","branding"]}}={}){
 const token="freelance-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_freelance_jobs WHERE id=?"))return job?{id:"j1"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/"+(mode==="job"?"freelance-jobs":"freelance-applications"),{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=freelance-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await(mode==="job"?createJob:createApplication)({request,env}),writes};
}
test("manager can create freelance job",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_freelance_jobs/)});
test("viewer cannot create freelance jobs",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("budget max cannot be below min",async()=>{const{response,writes}=await invoke({payload:{title:"Job",description:"Desc",budgetMin:100,budgetMax:50}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("manager can submit application to open job",async()=>{const{response,writes}=await invoke({mode:"application",payload:{jobId:"j1",applicantName:"Applicant",email:"applicant@example.test",proposal:"I can do this",bidAmount:1000}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_freelance_applications/)});
test("job from another workspace is rejected",async()=>{const{response,writes}=await invoke({mode:"application",job:false,payload:{jobId:"j1",applicantName:"Applicant",proposal:"Proposal",bidAmount:100}});assert.equal(response.status,404);assert.equal(writes.length,0)});
