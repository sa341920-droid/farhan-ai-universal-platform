import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const status=text(new URL(request.url).searchParams.get("status"),20);
 if(status&&!["subscribed","unsubscribed"].includes(status))return fail("Invalid subscriber status");
 let sql="SELECT id,email,full_name,source,status,subscribed_at,updated_at FROM v2_newsletter_subscribers WHERE workspace_id=?";
 const args=[w.workspaceId];if(status){sql+=" AND status=?";args.push(status)}sql+=" ORDER BY subscribed_at DESC LIMIT 2000";
 const r=await env.DB.prepare(sql).bind(...args).all();return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),email=text(b?.email,254).toLowerCase(),name=text(b?.fullName,160),source=text(b?.source,100);
 if(!emailPattern.test(email))return fail("Valid subscriber email is required");
 const sid=id();
 try{await env.DB.prepare("INSERT INTO v2_newsletter_subscribers(id,workspace_id,email,full_name,source) VALUES(?,?,?,?,?)").bind(sid,w.workspaceId,email,name,source).run()}
 catch{return fail("Subscriber email already exists in this workspace",409)}
 await audit(env,a.user.id,"newsletter.subscriber_add","newsletter_subscriber",sid);
 return json({ok:true,id:sid,status:"subscribed"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),sid=text(b?.id,64),status=text(b?.status,20);
 if(!sid||!["subscribed","unsubscribed"].includes(status))return fail("Subscriber id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_newsletter_subscribers SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,sid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Subscriber not found",404);
 await audit(env,a.user.id,"newsletter.subscriber_update","newsletter_subscriber",sid);
 return json({ok:true,id:sid,status});
}
