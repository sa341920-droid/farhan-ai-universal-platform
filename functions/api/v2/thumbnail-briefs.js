import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const platforms=new Set(["youtube","instagram","tiktok","facebook","general"]);
const ratios=new Set(["16:9","1:1","9:16","4:5"]);
const statuses=new Set(["draft","approved","archived"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT id,title,platform,aspect_ratio,headline_text,visual_subject,style,color_notes,target_audience,prompt_text,status,created_at,updated_at FROM v2_thumbnail_briefs WHERE workspace_id=? ORDER BY updated_at DESC LIMIT 500").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),title=text(b?.title,180),platform=text(b?.platform||"general",20),ratio=text(b?.aspectRatio||"16:9",8),subject=text(b?.visualSubject,2000);
 if(!title||!platforms.has(platform)||!ratios.has(ratio)||!subject)return fail("Title, valid platform, aspect ratio and visual subject are required");
 const bid=id();
 await env.DB.prepare("INSERT INTO v2_thumbnail_briefs(id,workspace_id,title,platform,aspect_ratio,headline_text,visual_subject,style,color_notes,target_audience,prompt_text,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").bind(bid,w.workspaceId,title,platform,ratio,text(b?.headlineText,180),subject,text(b?.style,300),text(b?.colorNotes,500),text(b?.targetAudience,1000),text(b?.promptText,4000),a.user.id).run();
 await audit(env,a.user.id,"thumbnail_brief.create","thumbnail_brief",bid);
 return json({ok:true,id:bid,status:"draft"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),bid=text(b?.id,64),status=text(b?.status,20);
 if(!bid||!statuses.has(status))return fail("Thumbnail brief id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_thumbnail_briefs SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,bid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Thumbnail brief not found",404);
 await audit(env,a.user.id,"thumbnail_brief.update","thumbnail_brief",bid);
 return json({ok:true,id:bid,status});
}
