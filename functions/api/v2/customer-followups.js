import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const types=new Set(["call","whatsapp","email","visit","other"]);
const statuses=new Set(["pending","completed","cancelled"]);
function dueDate(value){if(value==null||value==="")return null;const d=new Date(value);return Number.isNaN(d.getTime())?false:d.toISOString()}
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const u=new URL(request.url),status=text(u.searchParams.get("status"),20),customerId=text(u.searchParams.get("customer_id"),64);
 if(status&&!statuses.has(status))return fail("Invalid follow-up status");
 if(customerId){const c=await env.DB.prepare("SELECT id FROM v2_customers WHERE id=? AND workspace_id=?").bind(customerId,w.workspaceId).first();if(!c)return fail("Customer not found",404)}
 let sql="SELECT f.id,f.customer_id,c.name customer_name,f.followup_type,f.subject,f.notes,f.due_at,f.status,f.completed_at,f.created_by,f.created_at,f.updated_at FROM v2_customer_followups f JOIN v2_customers c ON c.id=f.customer_id AND c.workspace_id=f.workspace_id WHERE f.workspace_id=?";
 const args=[w.workspaceId];if(status){sql+=" AND f.status=?";args.push(status)}if(customerId){sql+=" AND f.customer_id=?";args.push(customerId)}sql+=" ORDER BY CASE WHEN f.status='pending' THEN 0 ELSE 1 END, f.due_at IS NULL, f.due_at, f.created_at DESC LIMIT 500";
 const r=await env.DB.prepare(sql).bind(...args).all();return json({ok:true,workspace:w.workspace,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),customerId=text(b?.customerId,64),type=text(b?.followupType,20),subject=text(b?.subject,180),notes=text(b?.notes,2000),due=dueDate(b?.dueAt);
 if(!customerId||!subject||!types.has(type))return fail("Customer, follow-up type and subject are required");
 if(due===false)return fail("Invalid due date");
 const c=await env.DB.prepare("SELECT id FROM v2_customers WHERE id=? AND workspace_id=?").bind(customerId,w.workspaceId).first();
 if(!c)return fail("Customer not found",404);
 const fid=id();
 await env.DB.prepare("INSERT INTO v2_customer_followups(id,workspace_id,customer_id,followup_type,subject,notes,due_at,created_by) VALUES(?,?,?,?,?,?,?,?)").bind(fid,w.workspaceId,customerId,type,subject,notes,due,a.user.id).run();
 await audit(env,a.user.id,"customer_followup.create","customer_followup",fid);
 return json({ok:true,id:fid,status:"pending",workspaceId:w.workspaceId},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),fid=text(b?.id,64),status=text(b?.status,20);
 const hasNotes=Object.hasOwn(b||{},"notes"),notes=text(b?.notes,2000);
 const hasDue=Object.hasOwn(b||{},"dueAt"),due=hasDue?dueDate(b?.dueAt):null;
 if(!fid||!statuses.has(status))return fail("Follow-up id and valid status are required");
 if(due===false)return fail("Invalid due date");
 const r=await env.DB.prepare("UPDATE v2_customer_followups SET status=?,notes=CASE WHEN ?=1 THEN ? ELSE notes END,due_at=CASE WHEN ?=1 THEN ? ELSE due_at END,completed_at=CASE WHEN ?='completed' THEN CURRENT_TIMESTAMP ELSE NULL END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,hasNotes?1:0,notes,hasDue?1:0,due,status,fid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Follow-up not found",404);
 await audit(env,a.user.id,"customer_followup.update","customer_followup",fid);
 return json({ok:true,id:fid,status});
}
