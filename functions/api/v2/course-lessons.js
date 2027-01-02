import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["draft","published"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const courseId=text(new URL(request.url).searchParams.get("course_id"),64);if(!courseId)return fail("Course id required");
 const c=await env.DB.prepare("SELECT id FROM v2_courses WHERE id=? AND workspace_id=?").bind(courseId,w.workspaceId).first();if(!c)return fail("Course not found",404);
 const r=await env.DB.prepare("SELECT id,course_id,lesson_number,title,content_text,status,is_preview,created_at,updated_at FROM v2_course_lessons WHERE course_id=? AND workspace_id=? ORDER BY lesson_number LIMIT 1000").bind(courseId,w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),courseId=text(b?.courseId,64),title=text(b?.title,180),number=Number(b?.lessonNumber),preview=b?.isPreview===true;
 if(!courseId||!title||!Number.isInteger(number)||number<1)return fail("Course, lesson title and positive lesson number are required");
 const c=await env.DB.prepare("SELECT id FROM v2_courses WHERE id=? AND workspace_id=?").bind(courseId,w.workspaceId).first();if(!c)return fail("Course not found",404);
 const lid=id();
 try{await env.DB.prepare("INSERT INTO v2_course_lessons(id,workspace_id,course_id,lesson_number,title,content_text,is_preview,created_by) VALUES(?,?,?,?,?,?,?,?)").bind(lid,w.workspaceId,courseId,number,title,text(b?.content,12000),preview?1:0,a.user.id).run()}
 catch{return fail("Lesson number already exists in this course",409)}
 await audit(env,a.user.id,"course_lesson.create","course_lesson",lid);
 return json({ok:true,id:lid,status:"draft"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),lid=text(b?.id,64),hasStatus=Object.hasOwn(b||{},"status"),hasTitle=Object.hasOwn(b||{},"title"),hasContent=Object.hasOwn(b||{},"content"),hasPreview=Object.hasOwn(b||{},"isPreview");
 if(!lid||(!hasStatus&&!hasTitle&&!hasContent&&!hasPreview))return fail("Lesson id and at least one change are required");
 if(hasStatus&&!statuses.has(text(b.status,20)))return fail("Invalid lesson status");
 const title=hasTitle?text(b.title,180):null,content=hasContent?text(b.content,12000):null;
 if(hasTitle&&!title)return fail("Lesson title cannot be empty");
 if(hasPreview&&typeof b.isPreview!=="boolean")return fail("Preview must be true or false");
 const r=await env.DB.prepare("UPDATE v2_course_lessons SET status=CASE WHEN ?=1 THEN ? ELSE status END,title=CASE WHEN ?=1 THEN ? ELSE title END,content_text=CASE WHEN ?=1 THEN ? ELSE content_text END,is_preview=CASE WHEN ?=1 THEN ? ELSE is_preview END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(hasStatus?1:0,hasStatus?text(b.status,20):"draft",hasTitle?1:0,title,hasContent?1:0,content,hasPreview?1:0,hasPreview?(b.isPreview?1:0):0,lid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Lesson not found",404);
 await audit(env,a.user.id,"course_lesson.update","course_lesson",lid);
 return json({ok:true,id:lid,updated:true});
}
