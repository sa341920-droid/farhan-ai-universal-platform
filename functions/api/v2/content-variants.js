import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const platforms=new Set(["facebook","instagram","tiktok","youtube","linkedin","pinterest","x","whatsapp","blog","email"]);
const statuses=new Set(["draft","approved","archived"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const sourceId=text(new URL(request.url).searchParams.get("source_id"),64);if(!sourceId)return fail("Source id required");
 const s=await env.DB.prepare("SELECT id FROM v2_content_sources WHERE id=? AND workspace_id=?").bind(sourceId,w.workspaceId).first();if(!s)return fail("Content source not found",404);
 const r=await env.DB.prepare("SELECT id,source_id,platform,title,content_text,hashtags_json,status,created_at,updated_at FROM v2_content_variants WHERE source_id=? AND workspace_id=? ORDER BY created_at DESC LIMIT 500").bind(sourceId,w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),sourceId=text(b?.sourceId,64),platform=text(b?.platform,20),title=text(b?.title,180),content=text(b?.contentText,10000);
 const hashtags=Array.isArray(b?.hashtags)?b.hashtags.map(x=>text(x,80).replace(/^#/,"")).filter(Boolean).slice(0,50):[];
 if(!sourceId||!platforms.has(platform)||!title||!content)return fail("Source, valid platform, title and content are required");
 const s=await env.DB.prepare("SELECT id FROM v2_content_sources WHERE id=? AND workspace_id=?").bind(sourceId,w.workspaceId).first();if(!s)return fail("Content source not found",404);
 const vid=id();
 await env.DB.prepare("INSERT INTO v2_content_variants(id,workspace_id,source_id,platform,title,content_text,hashtags_json,created_by) VALUES(?,?,?,?,?,?,?,?)").bind(vid,w.workspaceId,sourceId,platform,title,content,JSON.stringify(hashtags),a.user.id).run();
 await audit(env,a.user.id,"content_variant.create","content_variant",vid);
 return json({ok:true,id:vid,status:"draft"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),vid=text(b?.id,64),status=text(b?.status,20);
 if(!vid||!statuses.has(status))return fail("Variant id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_content_variants SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,vid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Content variant not found",404);
 await audit(env,a.user.id,"content_variant.update","content_variant",vid);
 return json({ok:true,id:vid,status});
}
