import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost} from "../functions/api/v2/certificates.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",enrollment=true,payload={enrollmentId:"en1"}}={}){
 const token="certificate-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_course_enrollments e JOIN v2_courses c"))return enrollment?{id:"en1",student_name:"Student A",email:"student@example.test",status:"completed",course_title:"Course A"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/certificates",{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=certificate-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await onRequestPost({request,env}),writes};
}
test("manager can issue certificate for completed enrollment",async()=>{const{response,writes}=await invoke();const d=await response.json();assert.equal(response.status,201);assert.match(d.certificateNumber,/^CERT-\d{8}-[A-F0-9]{8}$/);assert.match(writes[0].sql,/INSERT INTO v2_course_certificates/)});
test("viewer cannot issue certificate",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("enrollment from another workspace is rejected",async()=>{const{response,writes}=await invoke({enrollment:false});assert.equal(response.status,404);assert.equal(writes.length,0)});
