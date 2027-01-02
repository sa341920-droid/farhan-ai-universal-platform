import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestPost as createQuiz} from "../functions/api/v2/quizzes.js";
import {onRequestPost as createQuestion} from "../functions/api/v2/quiz-questions.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke({role="manager",course=true,mode="quiz",payload={courseId:"c1",title:"Printing Basics",passPercent:70}}={}){
 const token="quiz-test",tokenHash=await hash(token),writes=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"u1",email:"owner@example.test"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return{id:"w1",name:"Workspace",slug:"workspace",role};
   if(sql.includes("FROM v2_courses WHERE id=?"))return course?{id:"c1"}:null;
   if(sql.includes("FROM v2_course_quizzes WHERE id=?"))return course?{id:"q1"}:null;
   return null;
  },
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request("https://app.example/api/v2/"+(mode==="quiz"?"quizzes":"quiz-questions"),{method:"POST",headers:{"content-type":"application/json",cookie:"farhan_v2_session=quiz-test","X-Workspace-Id":"w1"},body:JSON.stringify(payload)});
 return{response:await(mode==="quiz"?createQuiz:createQuestion)({request,env}),writes};
}
test("manager can create a course quiz",async()=>{const{response,writes}=await invoke();assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_course_quizzes/)});
test("viewer cannot create a quiz",async()=>{const{response,writes}=await invoke({role:"viewer"});assert.equal(response.status,403);assert.equal(writes.length,0)});
test("quiz pass percentage must be from 0 to 100",async()=>{const{response,writes}=await invoke({payload:{courseId:"c1",title:"Quiz",passPercent:101}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("manager can create multiple choice question",async()=>{const{response,writes}=await invoke({mode:"question",payload:{quizId:"q1",questionNumber:1,questionType:"multiple_choice",prompt:"Pick one",options:["A","B"],correctAnswer:"A",points:2}});assert.equal(response.status,201);assert.match(writes[0].sql,/INSERT INTO v2_quiz_questions/)});
test("multiple choice requires at least two options",async()=>{const{response,writes}=await invoke({mode:"question",payload:{quizId:"q1",questionNumber:1,questionType:"multiple_choice",prompt:"Pick one",options:["A"],correctAnswer:"A"}});assert.equal(response.status,400);assert.equal(writes.length,0)});
test("quiz from another workspace is rejected",async()=>{const{response,writes}=await invoke({mode:"question",course:false,payload:{quizId:"q1",questionNumber:1,questionType:"true_false",prompt:"True?",correctAnswer:"True"}});assert.equal(response.status,404);assert.equal(writes.length,0)});
