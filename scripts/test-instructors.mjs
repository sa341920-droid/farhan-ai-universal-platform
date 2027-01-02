import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as createInstructor} from "../functions/api/v2/instructors.js";
import {onRequestPost as assignInstructor} from "../functions/api/v2/course-instructors.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",course=true,instructor=true,mode="instructor",payload={name:"Teacher A",email:"teacher@example.test"}}={}){
 const token="instructor-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_courses WHERE id=?"))return course?{id:"c1"}:null;
   if(sql.includes("FROM v2_instructors WHERE id=?"))return instructor?{id:"i1",status:"active"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/"+(mode==="instructor"?"instructors":"course-instructors"),{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=instructor-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await(mode==="instructor"?createInstructor:assignInstructor)({request,env}),writes};
}
test("manager can create an instructor profile",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_instructors/)});
test("viewer cannot create instructor profiles",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("invalid instructor email is rejected",async()=>{const{response,writes}=await invoke({payload:{name:"Teacher",email:"invalid"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("manager can assign an active instructor to a course",async()=>{const{response,writes}=await invoke({mode:"assignment",payload:{courseId:"c1",instructorId:"i1",role:"assistant"}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_course_instructors/)});
test("course from another workspace is rejected",async()=>{const{response,writes}=await invoke({mode:"assignment",course:false,payload:{courseId:"c1",instructorId:"i1"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("inactive or foreign instructor is rejected",async()=>{const{response,writes}=await invoke({mode:"assignment",instructor:false,payload:{courseId:"c1",instructorId:"i1"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
