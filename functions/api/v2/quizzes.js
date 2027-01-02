import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["draft","published","archived"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT q.id,q.course_id,c.title course_title,q.title,q.description,q.status,q.pass_percent,q.created_at,q.updated_at,COUNT(x.id) question_count FROM v2_course_quizzes q JOIN v2_courses c ON c.id=q.course_id AND c.workspace_id=q.workspace_id LEFT JOIN v2_quiz_questions x ON x.quiz_id=q.id AND x.workspace_id=q.workspace_id WHERE q.workspace_id=? GROUP BY q.id ORDER BY q.created_at DESC LIMIT 500").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),courseId=text(b?.courseId,64),title=text(b?.title,180),description=text(b?.description,4000),pass=Number(b?.passPercent??60);
 if(!courseId||!title||!Number.isInteger(pass)||pass<0||pass>100)return fail("Course, quiz title and pass percentage from 0 to 100 are required");
 const c=await env.DB.prepare("SELECT id FROM v2_courses WHERE id=? AND workspace_id=?").bind(courseId,w.workspaceId).first();if(!c)return fail("Course not found",404);
 const qid=id();
 await env.DB.prepare("INSERT INTO v2_course_quizzes(id,workspace_id,course_id,title,description,pass_percent,created_by) VALUES(?,?,?,?,?,?,?)").bind(qid,w.workspaceId,courseId,title,description,pass,a.user.id).run();
 await audit(env,a.user.id,"quiz.create","course_quiz",qid);
 return json({ok:true,id:qid,status:"draft"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),qid=text(b?.id,64),hasStatus=Object.hasOwn(b||{},"status"),hasTitle=Object.hasOwn(b||{},"title"),hasPass=Object.hasOwn(b||{},"passPercent");
 if(!qid||(!hasStatus&&!hasTitle&&!hasPass))return fail("Quiz id and at least one change are required");
 const status=hasStatus?text(b.status,20):null,title=hasTitle?text(b.title,180):null,pass=hasPass?Number(b.passPercent):null;
 if(hasStatus&&!statuses.has(status))return fail("Invalid quiz status");
 if(hasTitle&&!title)return fail("Quiz title cannot be empty");
 if(hasPass&&(!Number.isInteger(pass)||pass<0||pass>100))return fail("Pass percentage must be from 0 to 100");
 const r=await env.DB.prepare("UPDATE v2_course_quizzes SET status=CASE WHEN ?=1 THEN ? ELSE status END,title=CASE WHEN ?=1 THEN ? ELSE title END,pass_percent=CASE WHEN ?=1 THEN ? ELSE pass_percent END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(hasStatus?1:0,status||"draft",hasTitle?1:0,title,hasPass?1:0,pass,qid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Quiz not found",404);
 await audit(env,a.user.id,"quiz.update","course_quiz",qid);
 return json({ok:true,id:qid,updated:true});
}
