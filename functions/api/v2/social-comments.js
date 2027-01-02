import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const platforms=new Set(["facebook","instagram","tiktok","youtube","linkedin","pinterest","x","whatsapp","general"]);
const statuses=new Set(["new","replied","hidden","flagged"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const status=text(new URL(request.url).searchParams.get("status"),20);
 if(status&&!statuses.has(status))return fail("Invalid comment status");
 let sql="SELECT id,platform,external_comment_id,author_name,author_handle,comment_text,post_url,received_at,status,created_at,updated_at FROM v2_social_comments WHERE workspace_id=?";
 const args=[w.workspaceId];if(status){sql+=" AND status=?";args.push(status)}sql+=" ORDER BY received_at DESC LIMIT 1000";
 const r=await env.DB.prepare(sql).bind(...args).all();return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),platform=text(b?.platform||"general",20),author=text(b?.authorName,160),comment=text(b?.commentText,4000),externalId=text(b?.externalCommentId,180)||null,handle=text(b?.authorHandle,120),postUrl=text(b?.postUrl,500);
 if(!platforms.has(platform)||!author||!comment)return fail("Valid platform, author name and comment text are required");
 const cid=id();
 try{await env.DB.prepare("INSERT INTO v2_social_comments(id,workspace_id,platform,external_comment_id,author_name,author_handle,comment_text,post_url,created_by) VALUES(?,?,?,?,?,?,?,?,?)").bind(cid,w.workspaceId,platform,externalId,author,handle,comment,postUrl,a.user.id).run()}
 catch{return fail("Comment already exists or could not be saved",409)}
 await audit(env,a.user.id,"social_comment.import","social_comment",cid);
 return json({ok:true,id:cid,status:"new"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),cid=text(b?.id,64),status=text(b?.status,20);
 if(!cid||!statuses.has(status))return fail("Comment id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_social_comments SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,cid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Comment not found",404);
 await audit(env,a.user.id,"social_comment.update","social_comment",cid);
 return json({ok:true,id:cid,status});
}
