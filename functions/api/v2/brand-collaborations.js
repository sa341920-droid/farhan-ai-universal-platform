import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["proposed","negotiating","confirmed","in_progress","completed","cancelled"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT c.id,c.partner_id,p.brand_name,c.title,c.platform,c.deliverables,c.compensation,c.currency,c.start_date,c.due_date,c.status,c.assigned_to,c.notes,c.created_at,c.updated_at FROM v2_brand_collaborations c JOIN v2_brand_partners p ON p.id=c.partner_id AND p.workspace_id=c.workspace_id WHERE c.workspace_id=? ORDER BY c.due_date,c.created_at DESC LIMIT 500").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),partnerId=text(b?.partnerId,64),title=text(b?.title,180),platform=text(b?.platform||"general",40),deliverables=text(b?.deliverables,2000),compensation=Number(b?.compensation??0),currency=text(b?.currency||"PKR",3).toUpperCase(),assignedTo=text(b?.assignedTo,64)||null;
 if(!partnerId||!title||!Number.isFinite(compensation)||compensation<0||currency.length!==3)return fail("Partner, collaboration title and non-negative compensation are required");
 const p=await env.DB.prepare("SELECT id FROM v2_brand_partners WHERE id=? AND workspace_id=?").bind(partnerId,w.workspaceId).first();if(!p)return fail("Brand partner not found",404);
 if(assignedTo){const m=await env.DB.prepare("SELECT user_id FROM v2_workspace_members WHERE user_id=? AND workspace_id=? AND status='active'").bind(assignedTo,w.workspaceId).first();if(!m)return fail("Active workspace assignee not found",404)}
 const cid=id();
 await env.DB.prepare("INSERT INTO v2_brand_collaborations(id,workspace_id,partner_id,title,platform,deliverables,compensation,currency,start_date,due_date,assigned_to,notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(cid,w.workspaceId,partnerId,title,platform,deliverables,compensation,currency,text(b?.startDate,10)||null,text(b?.dueDate,10)||null,assignedTo,text(b?.notes,2000),a.user.id).run();
 await audit(env,a.user.id,"brand_collaboration.create","brand_collaboration",cid);
 return json({ok:true,id:cid,status:"proposed"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),cid=text(b?.id,64),status=text(b?.status,20);
 if(!cid||!statuses.has(status))return fail("Collaboration id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_brand_collaborations SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,cid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Collaboration not found",404);
 await audit(env,a.user.id,"brand_collaboration.update","brand_collaboration",cid);
 return json({ok:true,id:cid,status});
}
