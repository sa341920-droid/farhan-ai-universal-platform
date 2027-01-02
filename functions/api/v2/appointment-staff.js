import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const appointmentId=text(new URL(request.url).searchParams.get("appointment_id"),64);if(!appointmentId)return fail("Appointment id required");
 const ap=await env.DB.prepare("SELECT id FROM v2_appointments WHERE id=? AND workspace_id=?").bind(appointmentId,w.workspaceId).first();if(!ap)return fail("Appointment not found",404);
 const r=await env.DB.prepare("SELECT x.id,x.staff_user_id,u.email,x.created_at FROM v2_appointment_staff_assignments x JOIN v2_users u ON u.id=x.staff_user_id WHERE x.appointment_id=? AND x.workspace_id=? ORDER BY u.email").bind(appointmentId,w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),appointmentId=text(b?.appointmentId,64),staffUserId=text(b?.staffUserId,64);
 if(!appointmentId||!staffUserId)return fail("Appointment and staff user are required");
 const ap=await env.DB.prepare("SELECT id FROM v2_appointments WHERE id=? AND workspace_id=?").bind(appointmentId,w.workspaceId).first();if(!ap)return fail("Appointment not found",404);
 const m=await env.DB.prepare("SELECT user_id FROM v2_workspace_members WHERE user_id=? AND workspace_id=? AND status='active'").bind(staffUserId,w.workspaceId).first();if(!m)return fail("Active workspace staff member not found",404);
 const sid=id();
 try{await env.DB.prepare("INSERT INTO v2_appointment_staff_assignments(id,workspace_id,appointment_id,staff_user_id,created_by) VALUES(?,?,?,?,?)").bind(sid,w.workspaceId,appointmentId,staffUserId,a.user.id).run()}
 catch{return fail("Staff member is already assigned or has an overlapping appointment",409)}
 await audit(env,a.user.id,"appointment.staff_assign","appointment_staff",sid);
 return json({ok:true,id:sid,staffUserId},201);
}
