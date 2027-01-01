import {json,fail,body,id,text,requireUser,audit} from "../../../_v2/shared.js";
async function member(env,wid,uid){return env.DB.prepare("SELECT m.role,w.status FROM v2_workspace_members m JOIN v2_workspaces w ON w.id=m.workspace_id WHERE m.workspace_id=? AND m.user_id=? AND m.status='active'").bind(wid,uid).first()}
const managers=new Set(["owner","admin","manager"]),writers=new Set(["owner","admin","manager","editor"]);
async function canWrite(env,wid,cid,uid,role){
 if(managers.has(role))return true;
 const a=await env.DB.prepare("SELECT role FROM v2_channel_assignments WHERE workspace_id=? AND channel_id=? AND user_id=?").bind(wid,cid,uid).first();
 return !!a&&["manager","editor"].includes(a.role);
}
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const u=new URL(request.url),wid=text(u.searchParams.get("workspaceId"),64);if(!wid)return fail("workspaceId required");
 const m=await member(env,wid,a.user.id);if(!m||m.status!=="active")return fail("Workspace access denied",403);
 const sql="SELECT s.*,c.title AS content_title,c.content_type,ch.name AS channel_name,ch.platform FROM v2_creator_schedule s JOIN v2_creator_content c ON c.id=s.content_id JOIN v2_channels ch ON ch.id=s.channel_id WHERE s.workspace_id=?"+(managers.has(m.role)?"":" AND (NOT EXISTS (SELECT 1 FROM v2_channel_assignments ax WHERE ax.workspace_id=s.workspace_id AND ax.channel_id=s.channel_id) OR EXISTS (SELECT 1 FROM v2_channel_assignments aa WHERE aa.workspace_id=s.workspace_id AND aa.channel_id=s.channel_id AND aa.user_id=?))")+" ORDER BY CASE s.status WHEN 'queued' THEN 0 ELSE 1 END,s.scheduled_for LIMIT 300";
 const r=managers.has(m.role)?await env.DB.prepare(sql).bind(wid).all():await env.DB.prepare(sql).bind(wid,a.user.id).all();return json({ok:true,items:r.results,mode:"internal_calendar_no_external_publishing"});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const b=await body(request),cid=text(b?.contentId,64),channelId=text(b?.channelId,64),scheduledFor=text(b?.scheduledFor,80),timezone=text(b?.timezone||"Asia/Karachi",80);
 if(!cid||!channelId||!scheduledFor)return fail("contentId, channelId and scheduledFor are required");
 const parsed=Date.parse(scheduledFor);if(!Number.isFinite(parsed)||parsed<=Date.now())return fail("scheduledFor must be a valid future date/time");
 const c=await env.DB.prepare("SELECT id,workspace_id,status,channel_id FROM v2_creator_content WHERE id=?").bind(cid).first();if(!c)return fail("Content not found",404);
 const m=await member(env,c.workspace_id,a.user.id);if(!m||m.status!=="active"||!writers.has(m.role)||!await canWrite(env,c.workspace_id,channelId,a.user.id,m.role))return fail("Channel manager/editor permission required",403);
 if(c.status!=="approved")return fail("Only approved content can be added to the calendar");
 if(c.channel_id&&c.channel_id!==channelId)return fail("Content is assigned to a different channel",409);
 const ch=await env.DB.prepare("SELECT id FROM v2_channels WHERE id=? AND workspace_id=?").bind(channelId,c.workspace_id).first();if(!ch)return fail("Channel is outside this workspace",403);
 const sid=id();try{await env.DB.prepare("INSERT INTO v2_creator_schedule(id,workspace_id,content_id,channel_id,scheduled_for,timezone,created_by) VALUES(?,?,?,?,?,?,?)").bind(sid,c.workspace_id,cid,channelId,new Date(parsed).toISOString(),timezone,a.user.id).run();await audit(env,a.user.id,"creator.schedule.create","creator_schedule",sid);return json({ok:true,id:sid,status:"queued",externalPublishing:false,note:"Added to internal calendar only; no external post will be sent."},201)}catch{return fail("This content is already scheduled or the schedule could not be saved",409)}
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const b=await body(request),sid=text(b?.id,64);if(!sid)return fail("Schedule id required");
 const s=await env.DB.prepare("SELECT workspace_id,channel_id,status,created_by FROM v2_creator_schedule WHERE id=?").bind(sid).first();if(!s)return fail("Schedule not found",404);
 const m=await member(env,s.workspace_id,a.user.id);if(!m||m.status!=="active"||!await canWrite(env,s.workspace_id,s.channel_id,a.user.id,m.role))return fail("Channel manager/editor cancellation permission required",403);
 if(s.status!=="queued")return fail("Only queued calendar entries can be cancelled",409);
 await env.DB.prepare("UPDATE v2_creator_schedule SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='queued'").bind(sid).run();await audit(env,a.user.id,"creator.schedule.cancel","creator_schedule",sid);return json({ok:true,id:sid,status:"cancelled",externalPublishing:false});
}
