import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const appointmentId=text(new URL(request.url).searchParams.get("appointment_id"),64);if(!appointmentId)return fail("Appointment id required");
 const ap=await env.DB.prepare("SELECT id FROM v2_appointments WHERE id=? AND workspace_id=?").bind(appointmentId,w.workspaceId).first();if(!ap)return fail("Appointment not found",404);
 const r=await env.DB.prepare("SELECT x.id,x.service_id,s.service_name,x.price_snapshot,x.created_at FROM v2_appointment_services x JOIN v2_bookable_services s ON s.id=x.service_id AND s.workspace_id=x.workspace_id WHERE x.appointment_id=? AND x.workspace_id=? ORDER BY s.service_name").bind(appointmentId,w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),appointmentId=text(b?.appointmentId,64),serviceId=text(b?.serviceId,64);
 if(!appointmentId||!serviceId)return fail("Appointment and service are required");
 const ap=await env.DB.prepare("SELECT id FROM v2_appointments WHERE id=? AND workspace_id=?").bind(appointmentId,w.workspaceId).first();if(!ap)return fail("Appointment not found",404);
 const s=await env.DB.prepare("SELECT id,price,status FROM v2_bookable_services WHERE id=? AND workspace_id=?").bind(serviceId,w.workspaceId).first();if(!s||s.status!=="active")return fail("Active service not found",404);
 const idValue=id();
 try{await env.DB.prepare("INSERT INTO v2_appointment_services(id,workspace_id,appointment_id,service_id,price_snapshot,created_by) VALUES(?,?,?,?,?,?)").bind(idValue,w.workspaceId,appointmentId,serviceId,Number(s.price)||0,a.user.id).run()}
 catch{return fail("Service already linked or failed workspace validation",409)}
 await audit(env,a.user.id,"appointment.service_add","appointment_service",idValue);
 return json({ok:true,id:idValue,priceSnapshot:Number(s.price)||0},201);
}
