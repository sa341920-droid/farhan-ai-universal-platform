import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const platforms=new Set(["facebook","instagram","tiktok","youtube","linkedin","pinterest","x","general"]);
const statuses=new Set(["draft","approved","archived"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT id,campaign_id,title,platform,headline,primary_text,description,call_to_action,target_audience,creative_brief,status,created_at,updated_at FROM v2_ad_creatives WHERE workspace_id=? ORDER BY updated_at DESC LIMIT 500").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),title=text(b?.title,180),platform=text(b?.platform||"general",20),primary=text(b?.primaryText,5000),campaignId=text(b?.campaignId,64)||null;
 if(!title||!primary||!platforms.has(platform))return fail("Creative title, primary text and valid platform are required");
 if(campaignId){const c=await env.DB.prepare("SELECT id FROM v2_campaign_plans WHERE id=? AND workspace_id=?").bind(campaignId,w.workspaceId).first();if(!c)return fail("Campaign not found",404)}
 const aid=id();
 await env.DB.prepare("INSERT INTO v2_ad_creatives(id,workspace_id,campaign_id,title,platform,headline,primary_text,description,call_to_action,target_audience,creative_brief,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").bind(aid,w.workspaceId,campaignId,title,platform,text(b?.headline,180),primary,text(b?.description,500),text(b?.callToAction,80),text(b?.targetAudience,1000),text(b?.creativeBrief,3000),a.user.id).run();
 await audit(env,a.user.id,"ad_creative.create","ad_creative",aid);
 return json({ok:true,id:aid,status:"draft"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),aid=text(b?.id,64),status=text(b?.status,20);
 if(!aid||!statuses.has(status))return fail("Creative id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_ad_creatives SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,aid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Ad creative not found",404);
 await audit(env,a.user.id,"ad_creative.update","ad_creative",aid);
 return json({ok:true,id:aid,status});
}
