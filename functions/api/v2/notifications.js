import {json,fail,body,id,text,requireUser,requireWorkspace,audit} from "../../_v2/shared.js";
const categories=new Set(["general","task","project","lead","finance","security","system"]);
const safeLink=v=>!v||(/^\/(?!\/)[^\r\n]*$/.test(v)&&!v.startsWith("/\\"));
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const u=new URL(request.url),unread=u.searchParams.get("unread")==="1",limit=Math.min(100,Math.max(1,Number(u.searchParams.get("limit"))||50));
 const sql="SELECT id,title,message,category,link,read_at,created_at FROM v2_notifications WHERE workspace_id=? AND user_id=?"+(unread?" AND read_at IS NULL":"")+" ORDER BY created_at DESC LIMIT ?";
 const r=await env.DB.prepare(sql).bind(w.workspaceId,a.user.id,limit).all();
 const count=await env.DB.prepare("SELECT COUNT(*) AS total FROM v2_notifications WHERE workspace_id=? AND user_id=? AND read_at IS NULL").bind(w.workspaceId,a.user.id).first();
 return json({ok:true,items:r.results||[],unreadCount:Number(count?.total||0)});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const b=await body(request),title=text(b?.title,160),message=text(b?.message,3000),category=text(b?.category||"general",20),link=text(b?.link,500);
 if(!title)return fail("Notification title is required");
 if(!categories.has(category)||!safeLink(link))return fail("Invalid notification category or internal link");
 const notificationId=id();
 await env.DB.prepare("INSERT INTO v2_notifications(id,workspace_id,user_id,title,message,category,link,created_by) VALUES(?,?,?,?,?,?,?,?)").bind(notificationId,w.workspaceId,a.user.id,title,message,category,link||null,a.user.id).run();
 await audit(env,a.user.id,"notification.create","notification",notificationId);
 return json({ok:true,id:notificationId},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const b=await body(request),notificationId=text(b?.id,64),read=b?.read;
 if(!notificationId||typeof read!=="boolean")return fail("Notification id and boolean read value are required");
 const r=await env.DB.prepare("UPDATE v2_notifications SET read_at=? WHERE id=? AND workspace_id=? AND user_id=?").bind(read?new Date().toISOString():null,notificationId,w.workspaceId,a.user.id).run();
 if(!(r.meta?.changes>0))return fail("Notification not found in this workspace",404);
 await audit(env,a.user.id,read?"notification.read":"notification.unread","notification",notificationId);
 return json({ok:true,id:notificationId,read});
}
