import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT t.id,t.subject,t.status,t.created_by,t.created_at,t.updated_at,(SELECT COUNT(*) FROM v2_inbox_messages m WHERE m.thread_id=t.id AND m.workspace_id=t.workspace_id) message_count,(SELECT MAX(m.created_at) FROM v2_inbox_messages m WHERE m.thread_id=t.id AND m.workspace_id=t.workspace_id) last_message_at,rec.last_read_at FROM v2_inbox_threads t JOIN v2_inbox_recipients rec ON rec.thread_id=t.id AND rec.workspace_id=t.workspace_id WHERE t.workspace_id=? AND rec.user_id=? ORDER BY COALESCE(last_message_at,t.updated_at) DESC LIMIT 500").bind(w.workspaceId,a.user.id).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),subject=text(b?.subject,180),message=text(b?.message,8000),recipients=Array.isArray(b?.recipientIds)?[...new Set(b.recipientIds.map(x=>text(x,64)).filter(Boolean))].slice(0,50):[];
 if(!subject||!message)return fail("Thread subject and first message are required");
 const all=[...new Set([a.user.id,...recipients])];
 for(const uid of all){const m=await env.DB.prepare("SELECT user_id FROM v2_workspace_members WHERE user_id=? AND workspace_id=? AND status='active'").bind(uid,w.workspaceId).first();if(!m)return fail("Every recipient must be an active workspace member",404)}
 const tid=id(),mid=id();
 await env.DB.batch([
  env.DB.prepare("INSERT INTO v2_inbox_threads(id,workspace_id,subject,created_by) VALUES(?,?,?,?)").bind(tid,w.workspaceId,subject,a.user.id),
  ...all.map(uid=>env.DB.prepare("INSERT INTO v2_inbox_recipients(id,workspace_id,thread_id,user_id,last_read_at) VALUES(?,?,?,?,CASE WHEN ?=? THEN CURRENT_TIMESTAMP ELSE NULL END)").bind(id(),w.workspaceId,tid,uid,uid,a.user.id)),
  env.DB.prepare("INSERT INTO v2_inbox_messages(id,workspace_id,thread_id,sender_user_id,body_text) VALUES(?,?,?,?,?)").bind(mid,w.workspaceId,tid,a.user.id,message)
 ]);
 await audit(env,a.user.id,"inbox.thread_create","inbox_thread",tid);
 return json({ok:true,id:tid,status:"open"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const b=await body(request),tid=text(b?.id,64),action=text(b?.action,20);
 if(!tid||!["read","archive"].includes(action))return fail("Thread id and read/archive action are required");
 const r=action==="read"
  ? await env.DB.prepare("UPDATE v2_inbox_recipients SET last_read_at=CURRENT_TIMESTAMP WHERE thread_id=? AND workspace_id=? AND user_id=?").bind(tid,w.workspaceId,a.user.id).run()
  : await env.DB.prepare("UPDATE v2_inbox_threads SET status='archived',updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=? AND created_by=?").bind(tid,w.workspaceId,a.user.id).run();
 if(!(r.meta?.changes>0))return fail("Thread not found or action not permitted",404);
 await audit(env,a.user.id,"inbox.thread_"+action,"inbox_thread",tid);
 return json({ok:true,id:tid,action});
}
