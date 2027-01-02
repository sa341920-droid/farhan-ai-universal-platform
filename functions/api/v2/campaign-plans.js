import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["draft","active","paused","completed","cancelled"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT c.id,c.name,c.objective,c.target_audience,c.channels_json,c.start_date,c.end_date,c.budget_limit,c.currency,c.status,c.created_at,c.updated_at,COUNT(t.id) task_count FROM v2_campaign_plans c LEFT JOIN v2_campaign_tasks t ON t.campaign_id=c.id AND t.workspace_id=c.workspace_id WHERE c.workspace_id=? GROUP BY c.id ORDER BY c.created_at DESC LIMIT 500").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),name=text(b?.name,180),objective=text(b?.objective,2000),audience=text(b?.targetAudience,1000),budget=Number(b?.budgetLimit??0),currency=text(b?.currency||"PKR",3).toUpperCase();
 const channels=Array.isArray(b?.channels)?b.channels.map(x=>text(x,40)).filter(Boolean).slice(0,20):[];
 const start=text(b?.startDate,10)||null,end=text(b?.endDate,10)||null;
 if(!name||!Number.isFinite(budget)||budget<0||currency.length!==3)return fail("Campaign name, non-negative budget and 3-letter currency are required");
 if((start&&Number.isNaN(Date.parse(start)))||(end&&Number.isNaN(Date.parse(end))))return fail("Campaign dates must be valid dates");
 if(start&&end&&end<start)return fail("Campaign end date must not be before start date");
 const cid=id();
 await env.DB.prepare("INSERT INTO v2_campaign_plans(id,workspace_id,name,objective,target_audience,channels_json,start_date,end_date,budget_limit,currency,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind(cid,w.workspaceId,name,objective,audience,JSON.stringify(channels),start,end,budget,currency,a.user.id).run();
 await audit(env,a.user.id,"campaign_plan.create","campaign_plan",cid);
 return json({ok:true,id:cid,status:"draft"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),cid=text(b?.id,64),status=text(b?.status,20);
 if(!cid||!statuses.has(status))return fail("Campaign id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_campaign_plans SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,cid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Campaign not found",404);
 await audit(env,a.user.id,"campaign_plan.update","campaign_plan",cid);
 return json({ok:true,id:cid,status});
}
