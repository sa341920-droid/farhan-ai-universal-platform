import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const topicId=text(new URL(request.url).searchParams.get("topic_id"),64);if(!topicId)return fail("Topic id required");
 const t=await env.DB.prepare("SELECT id FROM v2_forum_topics WHERE id=? AND workspace_id=?").bind(topicId,w.workspaceId).first();if(!t)return fail("Topic not found",404);
 const r=await env.DB.prepare("SELECT p.id,p.topic_id,p.body_text,p.status,p.created_by,u.email author_email,p.created_at FROM v2_forum_posts p JOIN v2_users u ON u.id=p.created_by WHERE p.topic_id=? AND p.workspace_id=? ORDER BY p.created_at LIMIT 1000").bind(topicId,w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),topicId=text(b?.topicId,64),bodyText=text(b?.bodyText,10000);
 if(!topicId||!bodyText)return fail("Topic and reply text are required");
 const t=await env.DB.prepare("SELECT id,status FROM v2_forum_topics WHERE id=? AND workspace_id=?").bind(topicId,w.workspaceId).first();if(!t||t.status!=="open")return fail("Open forum topic not found",404);
 const pid=id();
 await env.DB.prepare("INSERT INTO v2_forum_posts(id,workspace_id,topic_id,body_text,created_by) VALUES(?,?,?,?,?)").bind(pid,w.workspaceId,topicId,bodyText,a.user.id).run();
 await audit(env,a.user.id,"forum.reply_create","forum_post",pid);
 return json({ok:true,id:pid,status:"visible"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),pid=text(b?.id,64),status=text(b?.status,20);
 if(!pid||!["visible","hidden"].includes(status))return fail("Post id and valid moderation status are required");
 const r=await env.DB.prepare("UPDATE v2_forum_posts SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,pid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Forum post not found",404);
 await audit(env,a.user.id,"forum.reply_moderate","forum_post",pid);
 return json({ok:true,id:pid,status});
}
