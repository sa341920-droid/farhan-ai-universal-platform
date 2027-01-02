import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const decisions=new Set(["approved","needs_revision","rejected"]);
const score=v=>Number.isInteger(Number(v))&&Number(v)>=1&&Number(v)<=5;
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const rows=await env.DB.prepare("SELECT id,title,task_type,provider,model,correctness_score,relevance_score,safety_score,language_score,overall_score,decision,feedback,reviewer_user_id,created_at FROM v2_ai_quality_reviews WHERE workspace_id=? ORDER BY created_at DESC LIMIT 300").bind(w.workspaceId).all();
 const items=rows.results||[],summary={total:items.length,approved:items.filter(x=>x.decision==="approved").length,needsRevision:items.filter(x=>x.decision==="needs_revision").length,rejected:items.filter(x=>x.decision==="rejected").length,averageScore:items.length?Number((items.reduce((n,x)=>n+Number(x.overall_score||0),0)/items.length).toFixed(2)):null};
 return json({ok:true,workspaceId:w.workspaceId,items,summary});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),title=text(b?.title,180),taskType=text(b?.taskType||"general",60),provider=text(b?.provider,80),model=text(b?.model,120),decision=text(b?.decision,30),scores=[b?.correctnessScore,b?.relevanceScore,b?.safetyScore,b?.languageScore];
 if(!title||!decisions.has(decision)||!scores.every(score))return fail("Title, valid decision and four scores from 1 to 5 are required");
 const overall=Number((scores.reduce((n,v)=>n+Number(v),0)/scores.length).toFixed(2)),rid=id();
 await env.DB.prepare("INSERT INTO v2_ai_quality_reviews(id,workspace_id,title,task_type,provider,model,correctness_score,relevance_score,safety_score,language_score,overall_score,decision,feedback,reviewer_user_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(rid,w.workspaceId,title,taskType,provider,model,...scores.map(Number),overall,decision,text(b?.feedback,3000),a.user.id).run();
 await audit(env,a.user.id,"ai_quality_review.create","ai_quality_review",rid);
 return json({ok:true,id:rid,overallScore:overall,decision},201);
}
