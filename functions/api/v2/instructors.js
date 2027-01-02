import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT i.id,i.name,i.email,i.phone,i.bio,i.status,i.created_at,i.updated_at,COUNT(ci.id) course_count FROM v2_instructors i LEFT JOIN v2_course_instructors ci ON ci.instructor_id=i.id AND ci.workspace_id=i.workspace_id AND ci.status='active' WHERE i.workspace_id=? GROUP BY i.id ORDER BY i.name LIMIT 500").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),name=text(b?.name,160),email=text(b?.email,254).toLowerCase(),phone=text(b?.phone,40),bio=text(b?.bio,2000);
 if(!name||!emailPattern.test(email))return fail("Instructor name and valid email are required");
 const iid=id();
 try{await env.DB.prepare("INSERT INTO v2_instructors(id,workspace_id,name,email,phone,bio,created_by) VALUES(?,?,?,?,?,?,?)").bind(iid,w.workspaceId,name,email,phone,bio,a.user.id).run()}
 catch{return fail("Instructor email already exists in this workspace",409)}
 await audit(env,a.user.id,"instructor.create","instructor",iid);
 return json({ok:true,id:iid,status:"active"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),iid=text(b?.id,64),status=text(b?.status,20);
 if(!iid||!["active","inactive"].includes(status))return fail("Instructor id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_instructors SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,iid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Instructor not found",404);
 await audit(env,a.user.id,"instructor.update","instructor",iid);
 return json({ok:true,id:iid,status});
}
