import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const types=new Set(["multiple_choice","true_false","short_answer"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const quizId=text(new URL(request.url).searchParams.get("quiz_id"),64);if(!quizId)return fail("Quiz id required");
 const q=await env.DB.prepare("SELECT id FROM v2_course_quizzes WHERE id=? AND workspace_id=?").bind(quizId,w.workspaceId).first();if(!q)return fail("Quiz not found",404);
 const r=await env.DB.prepare("SELECT id,quiz_id,question_number,question_type,prompt,options_json,correct_answer,points,created_at,updated_at FROM v2_quiz_questions WHERE quiz_id=? AND workspace_id=? ORDER BY question_number LIMIT 1000").bind(quizId,w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),quizId=text(b?.quizId,64),number=Number(b?.questionNumber),type=text(b?.questionType,24),prompt=text(b?.prompt,2000),answer=text(b?.correctAnswer,1000),points=Number(b?.points??1);
 let options=Array.isArray(b?.options)?b.options.map(x=>text(x,300)).filter(Boolean):[];
 if(!quizId||!Number.isInteger(number)||number<1||!types.has(type)||!prompt||!answer||!Number.isFinite(points)||points<=0)return fail("Quiz, question number, type, prompt, answer and positive points are required");
 if(type==="multiple_choice"&&(options.length<2||options.length>10))return fail("Multiple-choice questions need 2 to 10 options");
 if(type==="true_false")options=["True","False"];
 if(type==="short_answer")options=[];
 const q=await env.DB.prepare("SELECT id FROM v2_course_quizzes WHERE id=? AND workspace_id=?").bind(quizId,w.workspaceId).first();if(!q)return fail("Quiz not found",404);
 const qid=id();
 try{await env.DB.prepare("INSERT INTO v2_quiz_questions(id,workspace_id,quiz_id,question_number,question_type,prompt,options_json,correct_answer,points,created_by) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(qid,w.workspaceId,quizId,number,type,prompt,JSON.stringify(options),answer,points,a.user.id).run()}
 catch{return fail("Question number already exists in this quiz",409)}
 await audit(env,a.user.id,"quiz_question.create","quiz_question",qid);
 return json({ok:true,id:qid},201);
}
