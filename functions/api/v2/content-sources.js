import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const types=new Set(["article","video","podcast","social_post","email","other"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT s.id,s.title,s.source_type,s.source_text,s.source_url,s.created_at,s.updated_at,COUNT(v.id) variant_count FROM v2_content_sources s LEFT JOIN v2_content_variants v ON v.source_id=s.id AND v.workspace_id=s.workspace_id WHERE s.workspace_id=? GROUP BY s.id ORDER BY s.created_at DESC LIMIT 500").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),title=text(b?.title,180),type=text(b?.sourceType,20),sourceText=text(b?.sourceText,20000),url=text(b?.sourceUrl,1000);
 if(!title||!types.has(type)||!sourceText)return fail("Title, valid source type and source text are required");
 const sid=id();
 await env.DB.prepare("INSERT INTO v2_content_sources(id,workspace_id,title,source_type,source_text,source_url,created_by) VALUES(?,?,?,?,?,?,?)").bind(sid,w.workspaceId,title,type,sourceText,url,a.user.id).run();
 await audit(env,a.user.id,"content_source.create","content_source",sid);
 return json({ok:true,id:sid},201);
}
