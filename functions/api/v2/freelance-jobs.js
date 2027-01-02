import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["draft","open","paused","filled","closed"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT j.id,j.title,j.description,j.skills_json,j.budget_min,j.budget_max,j.currency,j.job_type,j.status,j.due_date,j.created_at,j.updated_at,COUNT(a.id) application_count FROM v2_freelance_jobs j LEFT JOIN v2_freelance_applications a ON a.job_id=j.id AND a.workspace_id=j.workspace_id WHERE j.workspace_id=? GROUP BY j.id ORDER BY j.created_at DESC LIMIT 500").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),title=text(b?.title,180),description=text(b?.description,8000),min=Number(b?.budgetMin??0),max=Number(b?.budgetMax??0),currency=text(b?.currency||"PKR",3).toUpperCase(),jobType=text(b?.jobType||"fixed",20);
 const skills=Array.isArray(b?.skills)?b.skills.map(x=>text(x,80)).filter(Boolean).slice(0,50):[];
 if(!title||!description||!Number.isFinite(min)||!Number.isFinite(max)||min<0||max<min||currency.length!==3||!["fixed","hourly"].includes(jobType))return fail("Job title, description and valid budget range are required");
 const jid=id();
 await env.DB.prepare("INSERT INTO v2_freelance_jobs(id,workspace_id,title,description,skills_json,budget_min,budget_max,currency,job_type,due_date,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind(jid,w.workspaceId,title,description,JSON.stringify(skills),min,max,currency,jobType,text(b?.dueDate,10)||null,a.user.id).run();
 await audit(env,a.user.id,"freelance_job.create","freelance_job",jid);
 return json({ok:true,id:jid,status:"draft"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),jid=text(b?.id,64),status=text(b?.status,20);
 if(!jid||!statuses.has(status))return fail("Job id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_freelance_jobs SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,jid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Freelance job not found",404);
 await audit(env,a.user.id,"freelance_job.update","freelance_job",jid);
 return json({ok:true,id:jid,status});
}
