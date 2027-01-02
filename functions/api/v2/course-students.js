import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["enrolled","paused","completed","cancelled"]);
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const courseId=text(new URL(request.url).searchParams.get("course_id"),64);if(!courseId)return fail("Course id required");
 const c=await env.DB.prepare("SELECT id FROM v2_courses WHERE id=? AND workspace_id=?").bind(courseId,w.workspaceId).first();if(!c)return fail("Course not found",404);
 const r=await env.DB.prepare("SELECT id,course_id,student_name,email,phone,status,progress_percent,enrolled_at,completed_at,created_at,updated_at FROM v2_course_enrollments WHERE course_id=? AND workspace_id=? ORDER BY enrolled_at DESC LIMIT 1000").bind(courseId,w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),courseId=text(b?.courseId,64),name=text(b?.studentName,160),email=text(b?.email,254).toLowerCase(),phone=text(b?.phone,40);
 if(!courseId||!name||!emailPattern.test(email))return fail("Course, student name and valid email are required");
 const c=await env.DB.prepare("SELECT id FROM v2_courses WHERE id=? AND workspace_id=?").bind(courseId,w.workspaceId).first();if(!c)return fail("Course not found",404);
 const sid=id();
 try{await env.DB.prepare("INSERT INTO v2_course_enrollments(id,workspace_id,course_id,student_name,email,phone,created_by) VALUES(?,?,?,?,?,?,?)").bind(sid,w.workspaceId,courseId,name,email,phone,a.user.id).run()}
 catch{return fail("Student is already enrolled in this course",409)}
 await audit(env,a.user.id,"course_student.enroll","course_enrollment",sid);
 return json({ok:true,id:sid,status:"enrolled",progressPercent:0},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),sid=text(b?.id,64),hasStatus=Object.hasOwn(b||{},"status"),hasProgress=Object.hasOwn(b||{},"progressPercent");
 if(!sid||(!hasStatus&&!hasProgress))return fail("Enrollment id and status or progress are required");
 const status=hasStatus?text(b.status,20):null,progress=hasProgress?Number(b.progressPercent):null;
 if(hasStatus&&!statuses.has(status))return fail("Invalid student status");
 if(hasProgress&&(!Number.isInteger(progress)||progress<0||progress>100))return fail("Progress must be an integer from 0 to 100");
 const finalProgress=hasStatus&&status==="completed"?100:progress;
 const r=await env.DB.prepare("UPDATE v2_course_enrollments SET status=CASE WHEN ?=1 THEN ? ELSE status END,progress_percent=CASE WHEN ?=1 THEN ? ELSE progress_percent END,completed_at=CASE WHEN ?='completed' THEN CURRENT_TIMESTAMP WHEN ?=1 THEN NULL ELSE completed_at END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(hasStatus?1:0,status||"enrolled",hasProgress||status==="completed"?1:0,finalProgress??0,status||"",hasStatus?1:0,sid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Enrollment not found",404);
 await audit(env,a.user.id,"course_student.update","course_enrollment",sid);
 return json({ok:true,id:sid,updated:true});
}
