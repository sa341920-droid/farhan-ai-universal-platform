import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const roles=new Set(["instructor","assistant","reviewer"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const courseId=text(new URL(request.url).searchParams.get("course_id"),64);if(!courseId)return fail("Course id required");
 const c=await env.DB.prepare("SELECT id FROM v2_courses WHERE id=? AND workspace_id=?").bind(courseId,w.workspaceId).first();if(!c)return fail("Course not found",404);
 const r=await env.DB.prepare("SELECT ci.id,ci.course_id,ci.instructor_id,i.name,i.email,ci.role,ci.status,ci.created_at FROM v2_course_instructors ci JOIN v2_instructors i ON i.id=ci.instructor_id AND i.workspace_id=ci.workspace_id WHERE ci.workspace_id=? AND ci.course_id=? ORDER BY i.name").bind(w.workspaceId,courseId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),courseId=text(b?.courseId,64),instructorId=text(b?.instructorId,64),role=text(b?.role||"instructor",20);
 if(!courseId||!instructorId||!roles.has(role))return fail("Course, instructor and valid assignment role are required");
 const c=await env.DB.prepare("SELECT id FROM v2_courses WHERE id=? AND workspace_id=?").bind(courseId,w.workspaceId).first();if(!c)return fail("Course not found",404);
 const i=await env.DB.prepare("SELECT id,status FROM v2_instructors WHERE id=? AND workspace_id=?").bind(instructorId,w.workspaceId).first();if(!i||i.status!=="active")return fail("Active instructor not found",404);
 const aid=id();
 try{await env.DB.prepare("INSERT INTO v2_course_instructors(id,workspace_id,course_id,instructor_id,role,created_by) VALUES(?,?,?,?,?,?)").bind(aid,w.workspaceId,courseId,instructorId,role,a.user.id).run()}
 catch{return fail("Instructor is already assigned to this course",409)}
 await audit(env,a.user.id,"course.instructor.assign","course_instructor",aid);
 return json({ok:true,id:aid,status:"active"},201);
}
