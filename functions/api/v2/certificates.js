import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
function certificateNumber(){const bytes=crypto.getRandomValues(new Uint8Array(4));return "CERT-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+[...bytes].map(x=>x.toString(16).padStart(2,"0")).join("").toUpperCase()}
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT id,enrollment_id,certificate_number,recipient_name,recipient_email,course_title,status,issued_at,notes FROM v2_course_certificates WHERE workspace_id=? ORDER BY issued_at DESC LIMIT 500").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),enrollmentId=text(b?.enrollmentId,64),notes=text(b?.notes,1000);
 if(!enrollmentId)return fail("Completed enrollment id is required");
 const e=await env.DB.prepare("SELECT e.id,e.student_name,e.email,e.status,c.title course_title FROM v2_course_enrollments e JOIN v2_courses c ON c.id=e.course_id AND c.workspace_id=e.workspace_id WHERE e.id=? AND e.workspace_id=?").bind(enrollmentId,w.workspaceId).first();
 if(!e)return fail("Enrollment not found",404);
 if(e.status!=="completed")return fail("Certificate can only be issued after course completion",409);
 const cid=id(),number=certificateNumber();
 try{await env.DB.prepare("INSERT INTO v2_course_certificates(id,workspace_id,enrollment_id,certificate_number,recipient_name,recipient_email,course_title,issued_by,notes) VALUES(?,?,?,?,?,?,?,?,?)").bind(cid,w.workspaceId,enrollmentId,number,e.student_name,e.email,e.course_title,a.user.id,notes).run()}
 catch{return fail("Certificate already exists for this enrollment",409)}
 await audit(env,a.user.id,"certificate.issue","course_certificate",cid);
 return json({ok:true,id:cid,certificateNumber:number,recipientName:e.student_name,courseTitle:e.course_title,status:"issued"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),cid=text(b?.id,64);
 if(!cid)return fail("Certificate id required");
 const r=await env.DB.prepare("UPDATE v2_course_certificates SET status='revoked' WHERE id=? AND workspace_id=? AND status='issued'").bind(cid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Issued certificate not found",404);
 await audit(env,a.user.id,"certificate.revoke","course_certificate",cid);
 return json({ok:true,id:cid,status:"revoked"});
}
