import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as createCourse} from "../functions/api/v2/courses.js";
import {onRequestPost as createLesson} from "../functions/api/v2/course-lessons.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",course=true,mode="course",payload={title:"Intro to Printing",price:0,currency:"PKR"}}={}){
 const token="course-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_courses WHERE id=?"))return course?{id:"c1"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/"+(mode==="course"?"courses":"course-lessons"),{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=course-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await(mode==="course"?createCourse:createLesson)({request,env}),writes};
}
test("manager can create a course",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_courses/)});
test("viewer cannot create a course",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("course price must be non-negative",async()=>{const{response,writes}=await invoke({payload:{title:"Course",price:-1,currency:"PKR"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("manager can create a lesson in an owned workspace course",async()=>{const{response,writes}=await invoke({mode:"lesson",payload:{courseId:"c1",title:"Lesson 1",lessonNumber:1,content:"Welcome"}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_course_lessons/)});
test("lesson cannot be added to another workspace course",async()=>{const{response,writes}=await invoke({mode:"lesson",course:false,payload:{courseId:"c1",title:"Lesson 1",lessonNumber:1}});assert.equal(response.status,404);assert.equal(writes.length,0)});
test("lesson number must be positive",async()=>{const{response,writes}=await invoke({mode:"lesson",payload:{courseId:"c1",title:"Lesson",lessonNumber:0}});assert.equal(response.status,400);assert.equal(writes.length,0)});
