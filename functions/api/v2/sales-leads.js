import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const stages=new Set(["lead","contacted","qualified","proposal","negotiation","won","lost"]);
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const stage=text(new URL(request.url).searchParams.get("stage"),20);if(stage&&!stages.has(stage))return fail("Invalid pipeline stage");
 let sql="SELECT l.id,l.customer_id,l.contact_name,l.company,l.email,l.phone,l.source,l.stage,l.estimated_value,l.currency,l.assigned_to,u.email assigned_email,l.next_followup_at,l.notes,l.created_at,l.updated_at FROM v2_sales_leads l LEFT JOIN v2_users u ON u.id=l.assigned_to WHERE l.workspace_id=?";
 const args=[w.workspaceId];if(stage){sql+=" AND l.stage=?";args.push(stage)}sql+=" ORDER BY l.updated_at DESC LIMIT 1000";
 const r=await env.DB.prepare(sql).bind(...args).all();return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),name=text(b?.contactName,160),email=text(b?.email,254).toLowerCase(),company=text(b?.company,180),phone=text(b?.phone,40),source=text(b?.source,80),customerId=text(b?.customerId,64)||null,assignedTo=text(b?.assignedTo,64)||null,value=Number(b?.estimatedValue??0),currency=text(b?.currency||"PKR",3).toUpperCase();
 if(!name||!Number.isFinite(value)||value<0||currency.length!==3||(email&&!emailPattern.test(email)))return fail("Contact name, valid email (if supplied) and non-negative estimated value are required");
 if(customerId){const c=await env.DB.prepare("SELECT id FROM v2_customers WHERE id=? AND workspace_id=?").bind(customerId,w.workspaceId).first();if(!c)return fail("Customer not found",404)}
 if(assignedTo){const m=await env.DB.prepare("SELECT user_id FROM v2_workspace_members WHERE user_id=? AND workspace_id=? AND status='active'").bind(assignedTo,w.workspaceId).first();if(!m)return fail("Active workspace assignee not found",404)}
 const lid=id();
 await env.DB.prepare("INSERT INTO v2_sales_leads(id,workspace_id,customer_id,contact_name,company,email,phone,source,estimated_value,currency,assigned_to,next_followup_at,notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(lid,w.workspaceId,customerId,name,company,email,phone,source,value,currency,assignedTo,text(b?.nextFollowupAt,40)||null,text(b?.notes,2000),a.user.id).run();
 await audit(env,a.user.id,"sales_lead.create","sales_lead",lid);
 return json({ok:true,id:lid,stage:"lead"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),lid=text(b?.id,64),stage=text(b?.stage,20),hasStage=Object.hasOwn(b||{},"stage"),hasValue=Object.hasOwn(b||{},"estimatedValue"),hasAssignee=Object.hasOwn(b||{},"assignedTo"),hasFollowup=Object.hasOwn(b||{},"nextFollowupAt"),hasNotes=Object.hasOwn(b||{},"notes");
 if(!lid||(!hasStage&&!hasValue&&!hasAssignee&&!hasFollowup&&!hasNotes))return fail("Lead id and at least one change are required");
 const value=hasValue?Number(b.estimatedValue):null,assignee=hasAssignee?text(b.assignedTo,64)||null:null;
 if(hasStage&&!stages.has(stage))return fail("Invalid pipeline stage");
 if(hasValue&&(!Number.isFinite(value)||value<0))return fail("Estimated value must be zero or more");
 if(hasAssignee&&assignee){const m=await env.DB.prepare("SELECT user_id FROM v2_workspace_members WHERE user_id=? AND workspace_id=? AND status='active'").bind(assignee,w.workspaceId).first();if(!m)return fail("Active workspace assignee not found",404)}
 const r=await env.DB.prepare("UPDATE v2_sales_leads SET stage=CASE WHEN ?=1 THEN ? ELSE stage END,estimated_value=CASE WHEN ?=1 THEN ? ELSE estimated_value END,assigned_to=CASE WHEN ?=1 THEN ? ELSE assigned_to END,next_followup_at=CASE WHEN ?=1 THEN ? ELSE next_followup_at END,notes=CASE WHEN ?=1 THEN ? ELSE notes END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(hasStage?1:0,stage||"lead",hasValue?1:0,value,hasAssignee?1:0,assignee,hasFollowup?1:0,text(b.nextFollowupAt,40)||null,hasNotes?1:0,text(b.notes,2000),lid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Lead not found",404);
 await audit(env,a.user.id,"sales_lead.update","sales_lead",lid);
 return json({ok:true,id:lid,updated:true});
}
