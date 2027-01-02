import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["requested","confirmed","completed","cancelled","no_show"]);
const validDate=s=>{const d=new Date(s);return !!s&&!Number.isNaN(d.getTime())};
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT b.id,b.service_id,s.service_name,b.customer_id,b.customer_name,b.customer_phone,b.start_at,b.end_at,b.status,b.assigned_to,u.email assigned_email,b.notes,b.created_at,b.updated_at FROM v2_appointments b JOIN v2_bookable_services s ON s.id=b.service_id AND s.workspace_id=b.workspace_id LEFT JOIN v2_users u ON u.id=b.assigned_to WHERE b.workspace_id=? ORDER BY b.start_at DESC LIMIT 1000").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),serviceId=text(b?.serviceId,64),customerId=text(b?.customerId,64)||null,name=text(b?.customerName,160),phone=text(b?.customerPhone,40),start=text(b?.startAt,40),end=text(b?.endAt,40),assignedTo=text(b?.assignedTo,64)||null;
 if(!serviceId||!name||!validDate(start)||!validDate(end)||new Date(end)<=new Date(start))return fail("Service, customer name and valid start/end times are required");
 const s=await env.DB.prepare("SELECT id,status FROM v2_bookable_services WHERE id=? AND workspace_id=?").bind(serviceId,w.workspaceId).first();if(!s||s.status!=="active")return fail("Active service not found",404);
 if(customerId){const c=await env.DB.prepare("SELECT id FROM v2_customers WHERE id=? AND workspace_id=?").bind(customerId,w.workspaceId).first();if(!c)return fail("Customer not found",404)}
 if(assignedTo){const m=await env.DB.prepare("SELECT user_id FROM v2_workspace_members WHERE user_id=? AND workspace_id=? AND status='active'").bind(assignedTo,w.workspaceId).first();if(!m)return fail("Active workspace assignee not found",404)}
 const bid=id();
 try{await env.DB.prepare("INSERT INTO v2_appointments(id,workspace_id,service_id,customer_id,customer_name,customer_phone,start_at,end_at,assigned_to,notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind(bid,w.workspaceId,serviceId,customerId,name,phone,new Date(start).toISOString(),new Date(end).toISOString(),assignedTo,text(b?.notes,2000),a.user.id).run()}
 catch{return fail("Appointment overlaps an existing staff booking or failed validation",409)}
 await audit(env,a.user.id,"appointment.create","appointment",bid);
 return json({ok:true,id:bid,status:"requested"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),bid=text(b?.id,64),status=text(b?.status,20);
 if(!bid||!statuses.has(status))return fail("Appointment id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_appointments SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,bid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Appointment not found",404);
 await audit(env,a.user.id,"appointment.update","appointment",bid);
 return json({ok:true,id:bid,status});
}
