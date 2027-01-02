import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["trial","active","past_due","cancelled","expired"]);
const validDate=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+"T00:00:00.000Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===s};
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT m.id,m.plan_id,p.name plan_name,m.customer_id,m.member_name,m.email,m.status,m.start_date,m.end_date,m.notes,m.created_at,m.updated_at FROM v2_community_memberships m JOIN v2_membership_plans p ON p.id=m.plan_id AND p.workspace_id=m.workspace_id WHERE m.workspace_id=? ORDER BY m.start_date DESC LIMIT 1000").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),planId=text(b?.planId,64),customerId=text(b?.customerId,64)||null,name=text(b?.memberName,160),email=text(b?.email,254).toLowerCase(),start=text(b?.startDate,10),end=text(b?.endDate,10)||null;
 if(!planId||!name||!validDate(start)||(end&&(!validDate(end)||end<start)))return fail("Active plan, member name and valid membership dates are required");
 const p=await env.DB.prepare("SELECT id,status FROM v2_membership_plans WHERE id=? AND workspace_id=?").bind(planId,w.workspaceId).first();if(!p||p.status!=="active")return fail("Active membership plan not found",404);
 if(customerId){const c=await env.DB.prepare("SELECT id FROM v2_customers WHERE id=? AND workspace_id=?").bind(customerId,w.workspaceId).first();if(!c)return fail("Customer not found",404)}
 const mid=id();
 await env.DB.prepare("INSERT INTO v2_community_memberships(id,workspace_id,plan_id,customer_id,member_name,email,start_date,end_date,notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(mid,w.workspaceId,planId,customerId,name,email,start,end,text(b?.notes,2000),a.user.id).run();
 await audit(env,a.user.id,"community_membership.create","community_membership",mid);
 return json({ok:true,id:mid,status:"active"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),mid=text(b?.id,64),status=text(b?.status,20);
 if(!mid||!statuses.has(status))return fail("Membership id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_community_memberships SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,mid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Community membership not found",404);
 await audit(env,a.user.id,"community_membership.update","community_membership",mid);
 return json({ok:true,id:mid,status});
}
