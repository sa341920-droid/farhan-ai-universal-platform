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
 const b=await body(request),cid=text(b?.id,64);
 const hasTitle=Object.hasOwn(b||{},"title"),hasPlatform=Object.hasOwn(b||{},"platform"),hasCaption=Object.hasOwn(b||{},"caption"),hasHashtags=Object.hasOwn(b||{},"hashtags"),hasStatus=Object.hasOwn(b||{},"status");
 if(!cid||(!hasTitle&&!hasPlatform&&!hasCaption&&!hasHashtags&&!hasStatus))return fail("Caption id and at least one change are required");
 const title=hasTitle?text(b.title,180):null,platform=hasPlatform?text(b.platform,20):null,caption=hasCaption?text(b.caption,5000):null,status=hasStatus?text(b.status,20):null;
 const hashtags=hasHashtags&&Array.isArray(b.hashtags)?b.hashtags.map(x=>text(x,80).replace(/^#/,"")).filter(Boolean).slice(0,50):[];
 if(hasTitle&&!title)return fail("Caption title cannot be empty");
 if(hasPlatform&&!platforms.has(platform))return fail("Invalid platform");
 if(hasCaption&&!caption)return fail("Caption text cannot be empty");
 if(hasStatus&&!statuses.has(status))return fail("Invalid caption status");
 if(hasHashtags&&!Array.isArray(b.hashtags))return fail("Hashtags must be a list");
 const r=await env.DB.prepare("UPDATE v2_caption_drafts SET title=CASE WHEN ?=1 THEN ? ELSE title END,platform=CASE WHEN ?=1 THEN ? ELSE platform END,caption=CASE WHEN ?=1 THEN ? ELSE caption END,hashtags_json=CASE WHEN ?=1 THEN ? ELSE hashtags_json END,status=CASE WHEN ?=1 THEN ? ELSE status END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(hasTitle?1:0,title,hasPlatform?1:0,platform,hasCaption?1:0,caption,hasHashtags?1:0,JSON.stringify(hashtags),hasStatus?1:0,status,cid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Caption draft not found",404);
 await audit(env,a.user.id,"caption.update","caption_draft",cid);
 return json({ok:true,id:cid,updated:true});
}
