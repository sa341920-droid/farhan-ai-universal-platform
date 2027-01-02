import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["draft","approved","archived"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT id,subject,preview_text,body_text,status,scheduled_at,created_at,updated_at FROM v2_newsletters WHERE workspace_id=? ORDER BY updated_at DESC LIMIT 500").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),subject=text(b?.subject,180),preview=text(b?.previewText,300),content=text(b?.bodyText,20000),scheduled=text(b?.scheduledAt,40)||null;
 if(!subject||!content)return fail("Newsletter subject and body are required");
 const nid=id();
 await env.DB.prepare("INSERT INTO v2_newsletters(id,workspace_id,subject,preview_text,body_text,scheduled_at,created_by) VALUES(?,?,?,?,?,?,?)").bind(nid,w.workspaceId,subject,preview,content,scheduled,a.user.id).run();
 await audit(env,a.user.id,"newsletter.create","newsletter",nid);
 return json({ok:true,id:nid,status:"draft"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),nid=text(b?.id,64),status=text(b?.status,20);
 if(!nid||!statuses.has(status))return fail("Newsletter id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_newsletters SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,nid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Newsletter not found",404);
 await audit(env,a.user.id,"newsletter.update","newsletter",nid);
 return json({ok:true,id:nid,status});
}
