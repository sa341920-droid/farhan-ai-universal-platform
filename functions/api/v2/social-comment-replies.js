import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const commentId=text(new URL(request.url).searchParams.get("comment_id"),64);if(!commentId)return fail("Comment id required");
 const c=await env.DB.prepare("SELECT id FROM v2_social_comments WHERE id=? AND workspace_id=?").bind(commentId,w.workspaceId).first();if(!c)return fail("Comment not found",404);
 const r=await env.DB.prepare("SELECT id,comment_id,reply_text,status,created_at,updated_at FROM v2_social_comment_replies WHERE comment_id=? AND workspace_id=? ORDER BY created_at DESC LIMIT 100").bind(commentId,w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),commentId=text(b?.commentId,64),reply=text(b?.replyText,4000);
 if(!commentId||!reply)return fail("Comment id and reply text are required");
 const c=await env.DB.prepare("SELECT id FROM v2_social_comments WHERE id=? AND workspace_id=?").bind(commentId,w.workspaceId).first();if(!c)return fail("Comment not found",404);
 const rid=id();
 await env.DB.prepare("INSERT INTO v2_social_comment_replies(id,workspace_id,comment_id,reply_text,created_by) VALUES(?,?,?,?,?)").bind(rid,w.workspaceId,commentId,reply,a.user.id).run();
 await audit(env,a.user.id,"social_comment.reply_draft","social_comment_reply",rid);
 return json({ok:true,id:rid,status:"draft"},201);
}

export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),rid=text(b?.id,64),status=text(b?.status,20);
 if(!rid||!["draft","approved"].includes(status))return fail("Reply id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_social_comment_replies SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,rid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Reply draft not found",404);
 await audit(env,a.user.id,"social_comment.reply_update","social_comment_reply",rid);
 return json({ok:true,id:rid,status});
}
