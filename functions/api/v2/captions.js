import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const platforms=new Set(["general","facebook","instagram","tiktok","youtube","linkedin","pinterest","whatsapp","x"]);
const statuses=new Set(["draft","approved","archived"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const u=new URL(request.url),status=text(u.searchParams.get("status"),20),platform=text(u.searchParams.get("platform"),20);
 if(status&&!statuses.has(status))return fail("Invalid caption status");
 if(platform&&!platforms.has(platform))return fail("Invalid platform");
 let sql="SELECT id,title,platform,caption,hashtags_json,status,created_at,updated_at FROM v2_caption_drafts WHERE workspace_id=?";
 const args=[w.workspaceId];if(status){sql+=" AND status=?";args.push(status)}if(platform){sql+=" AND platform=?";args.push(platform)}sql+=" ORDER BY updated_at DESC LIMIT 500";
 const r=await env.DB.prepare(sql).bind(...args).all();return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),title=text(b?.title,180),platform=text(b?.platform||"general",20),caption=text(b?.caption,5000);
 const hashtags=Array.isArray(b?.hashtags)?b.hashtags.map(x=>text(x,80).replace(/^#/,"")).filter(Boolean).slice(0,50):[];
 if(!title||!caption||!platforms.has(platform))return fail("Title, caption and valid platform are required");
 const cid=id();
 await env.DB.prepare("INSERT INTO v2_caption_drafts(id,workspace_id,title,platform,caption,hashtags_json,created_by) VALUES(?,?,?,?,?,?,?)").bind(cid,w.workspaceId,title,platform,caption,JSON.stringify(hashtags),a.user.id).run();
 await audit(env,a.user.id,"caption.create","caption_draft",cid);
 return json({ok:true,id:cid,status:"draft"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),cid=text(b?.id,64),status=text(b?.status,20);
 if(!cid||!statuses.has(status))return fail("Caption id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_caption_drafts SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,cid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Caption draft not found",404);
 await audit(env,a.user.id,"caption.update","caption_draft",cid);
 return json({ok:true,id:cid,status});
}
