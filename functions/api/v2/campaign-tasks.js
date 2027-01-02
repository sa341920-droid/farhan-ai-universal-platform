import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["todo","in_progress","done","cancelled"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const campaignId=text(new URL(request.url).searchParams.get("campaign_id"),64);if(!campaignId)return fail("Campaign id required");
 const c=await env.DB.prepare("SELECT id FROM v2_campaign_plans WHERE id=? AND workspace_id=?").bind(campaignId,w.workspaceId).first();if(!c)return fail("Campaign not found",404);
 const r=await env.DB.prepare("SELECT t.id,t.campaign_id,t.title,t.description,t.due_at,t.status,t.assigned_to,u.email assigned_email,t.created_at,t.updated_at FROM v2_campaign_tasks t LEFT JOIN v2_users u ON u.id=t.assigned_to WHERE t.campaign_id=? AND t.workspace_id=? ORDER BY t.due_at,t.created_at DESC LIMIT 1000").bind(campaignId,w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),campaignId=text(b?.campaignId,64),title=text(b?.title,180),description=text(b?.description,2000),due=text(b?.dueAt,40)||null,assignedTo=text(b?.assignedTo,64)||null;
 if(!campaignId||!title)return fail("Campaign and task title are required");
 const c=await env.DB.prepare("SELECT id FROM v2_campaign_plans WHERE id=? AND workspace_id=?").bind(campaignId,w.workspaceId).first();if(!c)return fail("Campaign not found",404);
 if(assignedTo){const m=await env.DB.prepare("SELECT user_id FROM v2_workspace_members WHERE user_id=? AND workspace_id=? AND status='active'").bind(assignedTo,w.workspaceId).first();if(!m)return fail("Active workspace assignee not found",404)}
 const tid=id();
 await env.DB.prepare("INSERT INTO v2_campaign_tasks(id,workspace_id,campaign_id,title,description,due_at,assigned_to,created_by) VALUES(?,?,?,?,?,?,?,?)").bind(tid,w.workspaceId,campaignId,title,description,due,assignedTo,a.user.id).run();
 await audit(env,a.user.id,"campaign_task.create","campaign_task",tid);
 return json({ok:true,id:tid,status:"todo"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),tid=text(b?.id,64),status=text(b?.status,20);
 if(!tid||!statuses.has(status))return fail("Task id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_campaign_tasks SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,tid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Campaign task not found",404);
 await audit(env,a.user.id,"campaign_task.update","campaign_task",tid);
 return json({ok:true,id:tid,status});
}
