import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["registered","cancelled","attended"]);
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const eventId=text(new URL(request.url).searchParams.get("event_id"),64);if(!eventId)return fail("Event id required");
 const e=await env.DB.prepare("SELECT id FROM v2_events WHERE id=? AND workspace_id=?").bind(eventId,w.workspaceId).first();if(!e)return fail("Event not found",404);
 const r=await env.DB.prepare("SELECT id,event_id,attendee_name,email,phone,status,created_at,updated_at FROM v2_event_registrations WHERE event_id=? AND workspace_id=? ORDER BY created_at DESC LIMIT 1000").bind(eventId,w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),eventId=text(b?.eventId,64),name=text(b?.attendeeName,160),email=text(b?.email,254).toLowerCase(),phone=text(b?.phone,40);
 if(!eventId||!name||!emailPattern.test(email))return fail("Event, attendee name and valid email are required");
 const e=await env.DB.prepare("SELECT id,status FROM v2_events WHERE id=? AND workspace_id=?").bind(eventId,w.workspaceId).first();if(!e)return fail("Event not found",404);
 if(e.status!=="published")return fail("Event is not open for registration",409);
 const rid=id();
 try{await env.DB.prepare("INSERT INTO v2_event_registrations(id,workspace_id,event_id,attendee_name,email,phone,created_by) VALUES(?,?,?,?,?,?,?)").bind(rid,w.workspaceId,eventId,name,email,phone,a.user.id).run()}
 catch{return fail("Registration could not be saved; event may be full or email already registered",409)}
 await audit(env,a.user.id,"event.register","event_registration",rid);
 return json({ok:true,id:rid,status:"registered"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),rid=text(b?.id,64),status=text(b?.status,20);
 if(!rid||!statuses.has(status))return fail("Registration id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_event_registrations SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,rid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Registration not found",404);
 await audit(env,a.user.id,"event_registration.update","event_registration",rid);
 return json({ok:true,id:rid,status});
}
