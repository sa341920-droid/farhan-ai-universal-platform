import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost} from "../functions/api/v2/course-students.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",course=true,payload={courseId:"c1",studentName:"Student A",email:"student@example.test"}}={}){
 const token="student-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_courses WHERE id=?"))return course?{id:"c1"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/course-students",{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=student-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await onRequestPost({request,env}),writes};
}
test("manager can enroll a student in a workspace course",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_course_enrollments/)});
test("viewer cannot enroll a student",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("invalid student email is rejected",async()=>{const{response,writes}=await invoke({payload:{courseId:"c1",studentName:"Student",email:"bad-email"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("course from another workspace is rejected",async()=>{const{response,writes}=await invoke({course:false});assert.equal(response.status,404);assert.equal(writes.length,0)});
