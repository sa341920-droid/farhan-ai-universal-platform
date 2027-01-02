import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["pending","shortlisted","accepted","rejected","withdrawn"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const jobId=text(new URL(request.url).searchParams.get("job_id"),64);if(!jobId)return fail("Job id required");
 const j=await env.DB.prepare("SELECT id FROM v2_freelance_jobs WHERE id=? AND workspace_id=?").bind(jobId,w.workspaceId).first();if(!j)return fail("Job not found",404);
 const r=await env.DB.prepare("SELECT id,job_id,applicant_name,email,proposal,bid_amount,status,notes,created_at,updated_at FROM v2_freelance_applications WHERE job_id=? AND workspace_id=? ORDER BY created_at DESC LIMIT 1000").bind(jobId,w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),jobId=text(b?.jobId,64),name=text(b?.applicantName,160),email=text(b?.email,254).toLowerCase(),proposal=text(b?.proposal,8000),bid=Number(b?.bidAmount??0);
 if(!jobId||!name||!proposal||!Number.isFinite(bid)||bid<0)return fail("Open job, applicant name, proposal and non-negative bid are required");
 const j=await env.DB.prepare("SELECT id FROM v2_freelance_jobs WHERE id=? AND workspace_id=? AND status='open'").bind(jobId,w.workspaceId).first();if(!j)return fail("Open freelance job not found",404);
 const aid=id();
 await env.DB.prepare("INSERT INTO v2_freelance_applications(id,workspace_id,job_id,applicant_name,email,proposal,bid_amount,created_by) VALUES(?,?,?,?,?,?,?,?)").bind(aid,w.workspaceId,jobId,name,email,proposal,bid,a.user.id).run();
 await audit(env,a.user.id,"freelance_application.create","freelance_application",aid);
 return json({ok:true,id:aid,status:"pending"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),aid=text(b?.id,64),status=text(b?.status,20);
 if(!aid||!statuses.has(status))return fail("Application id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_freelance_applications SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,aid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Freelance application not found",404);
 await audit(env,a.user.id,"freelance_application.update","freelance_application",aid);
 return json({ok:true,id:aid,status});
}
