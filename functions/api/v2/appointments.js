import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["scheduled","completed","cancelled","no_show"]);
function iso(value){if(!value)return null;const d=new Date(value);return Number.isNaN(d.getTime())?false:d.toISOString()}
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const u=new URL(request.url),status=text(u.searchParams.get("status"),20),from=iso(u.searchParams.get("from")),to=iso(u.searchParams.get("to"));
 if(status&&!statuses.has(status))return fail("Invalid appointment status");
 if(from===false||to===false)return fail("Invalid date filter");
 let sql="SELECT a.id,a.customer_id,c.name customer_name,a.title,a.start_at,a.end_at,a.location,a.notes,a.status,a.created_by,a.created_at,a.updated_at FROM v2_appointments a JOIN v2_customers c ON c.id=a.customer_id AND c.workspace_id=a.workspace_id WHERE a.workspace_id=?";
 const args=[w.workspaceId];if(status){sql+=" AND a.status=?";args.push(status)}if(from){sql+=" AND a.start_at>=?";args.push(from)}if(to){sql+=" AND a.start_at<=?";args.push(to)}sql+=" ORDER BY a.start_at ASC LIMIT 500";
 const r=await env.DB.prepare(sql).bind(...args).all();return json({ok:true,workspace:w.workspace,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),customerId=text(b?.customerId,64),title=text(b?.title,180),start=iso(b?.startAt),end=iso(b?.endAt);
 if(!customerId||!title||!start||!end)return fail("Customer, title, start and end are required");
 if(start===false||end===false)return fail("Invalid appointment date");
 if(end<=start)return fail("Appointment end must be after start");
 const c=await env.DB.prepare("SELECT id FROM v2_customers WHERE id=? AND workspace_id=?").bind(customerId,w.workspaceId).first();
 if(!c)return fail("Customer not found",404);
 const aid=id();
 await env.DB.prepare("INSERT INTO v2_appointments(id,workspace_id,customer_id,title,start_at,end_at,location,notes,created_by) VALUES(?,?,?,?,?,?,?,?,?)").bind(aid,w.workspaceId,customerId,title,start,end,text(b?.location,300),text(b?.notes,2000),a.user.id).run();
 await audit(env,a.user.id,"appointment.create","appointment",aid);
 return json({ok:true,id:aid,status:"scheduled",workspaceId:w.workspaceId},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),aid=text(b?.id,64),status=text(b?.status,20);
 if(!aid||!statuses.has(status))return fail("Appointment id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_appointments SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,aid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Appointment not found",404);
 await audit(env,a.user.id,"appointment.update","appointment",aid);
 return json({ok:true,id:aid,status});
}
