import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const tid=text(new URL(request.url).searchParams.get("thread_id"),64);if(!tid)return fail("Thread id required");
 const r=await env.DB.prepare("SELECT m.id,m.thread_id,m.sender_user_id,u.email sender_email,m.body_text,m.created_at FROM v2_inbox_messages m JOIN v2_users u ON u.id=m.sender_user_id JOIN v2_inbox_recipients rec ON rec.thread_id=m.thread_id AND rec.workspace_id=m.workspace_id WHERE m.thread_id=? AND m.workspace_id=? AND rec.user_id=? ORDER BY m.created_at LIMIT 1000").bind(tid,w.workspaceId,a.user.id).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),tid=text(b?.threadId,64),message=text(b?.message,8000);
 if(!tid||!message)return fail("Thread and message text are required");
 const rec=await env.DB.prepare("SELECT id FROM v2_inbox_recipients WHERE thread_id=? AND workspace_id=? AND user_id=?").bind(tid,w.workspaceId,a.user.id).first();if(!rec)return fail("Thread not found or access denied",404);
 const mid=id();
 try{await env.DB.prepare("INSERT INTO v2_inbox_messages(id,workspace_id,thread_id,sender_user_id,body_text) VALUES(?,?,?,?,?)").bind(mid,w.workspaceId,tid,a.user.id,message).run()}
 catch{return fail("Thread is archived or message could not be sent",409)}
 await env.DB.prepare("UPDATE v2_inbox_threads SET updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(tid,w.workspaceId).run();
 await audit(env,a.user.id,"inbox.message_create","inbox_message",mid);
 return json({ok:true,id:mid},201);
}
