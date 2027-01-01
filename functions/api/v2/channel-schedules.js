import {json,fail,body,id,text,requireUser,audit} from "../../_v2/shared.js";

const workspaceManagerRoles=new Set(["owner","admin","manager"]);
const channelWriteRoles=new Set(["manager","editor"]);
function validTimezone(value){
  try{new Intl.DateTimeFormat("en-US",{timeZone:value});return true}catch{return false}
}
function normalizeSchedule(value){
  if(!Array.isArray(value)||value.length>21)return null;
  const seen=new Set(),out=[];
  for(const item of value){
    if(!item||typeof item!=="object"||Array.isArray(item))return null;
    const day=Number(item.day),time=String(item.time||"");
    if(!Number.isInteger(day)||day<0||day>6||!/^([01]\\d|2[0-3]):[0-5]\\d$/.test(time))return null;
    const key=day+"@"+time;if(seen.has(key))return null;seen.add(key);
    out.push({day,time,enabled:item.enabled!==false});
  }
  return out;
}
async function member(env,wid,uid){
  return env.DB.prepare("SELECT m.role,w.status FROM v2_workspace_members m JOIN v2_workspaces w ON w.id=m.workspace_id WHERE m.workspace_id=? AND m.user_id=? AND m.status='active'").bind(wid,uid).first();
}
async function channelRole(env,wid,channelId,uid){
  return env.DB.prepare("SELECT role FROM v2_channel_assignments WHERE workspace_id=? AND channel_id=? AND user_id=?").bind(wid,channelId,uid).first();
}
async function canWriteChannel(env,wid,channelId,uid,workspaceRole){
  if(workspaceManagerRoles.has(workspaceRole))return true;
  const assignment=await channelRole(env,wid,channelId,uid);
  return !!assignment&&channelWriteRoles.has(assignment.role);
}
export async function onRequestGet({request,env}){
  const auth=await requireUser(request,env);if(auth.response)return auth.response;
  const u=new URL(request.url),wid=text(u.searchParams.get("workspaceId"),64);
  if(!wid)return fail("workspaceId required");
  const m=await member(env,wid,auth.user.id);
  if(!m||m.status!=="active")return fail("Workspace access denied",403);
  let r;
  if(workspaceManagerRoles.has(m.role)){
    r=await env.DB.prepare("SELECT s.*,c.name AS channel_name,c.platform FROM v2_channel_schedules s JOIN v2_channels c ON c.id=s.channel_id AND c.workspace_id=s.workspace_id WHERE s.workspace_id=? ORDER BY c.name,s.created_at DESC").bind(wid).all();
  }else{
    r=await env.DB.prepare("SELECT s.*,c.name AS channel_name,c.platform FROM v2_channel_schedules s JOIN v2_channels c ON c.id=s.channel_id AND c.workspace_id=s.workspace_id WHERE s.workspace_id=? AND (NOT EXISTS (SELECT 1 FROM v2_channel_assignments ax WHERE ax.workspace_id=s.workspace_id AND ax.channel_id=s.channel_id) OR EXISTS (SELECT 1 FROM v2_channel_assignments a WHERE a.workspace_id=s.workspace_id AND a.channel_id=s.channel_id AND a.user_id=?)) ORDER BY c.name,s.created_at DESC").bind(wid,auth.user.id).all();
  }
  return json({ok:true,items:(r.results||[]).map(x=>({...x,schedule:JSON.parse(x.schedule_json||"[]")})),mode:"internal_channel_schedule_no_external_publishing"});
}
export async function onRequestPost({request,env}){
  const auth=await requireUser(request,env);if(auth.response)return auth.response;
  const b=await body(request),wid=text(b?.workspaceId,64),channelId=text(b?.channelId,64);
  if(!wid||!channelId)return fail("workspaceId and channelId required");
  const m=await member(env,wid,auth.user.id);
  if(!m||m.status!=="active")return fail("Workspace access denied",403);
  const channel=await env.DB.prepare("SELECT id FROM v2_channels WHERE id=? AND workspace_id=?").bind(channelId,wid).first();
  if(!channel)return fail("Channel is outside this workspace",403);
  if(!await canWriteChannel(env,wid,channelId,auth.user.id,m.role))return fail("Channel manager/editor permission required",403);
  const timezone=text(b.timezone||"Asia/Karachi",80);
  if(!validTimezone(timezone))return fail("Invalid IANA timezone");
  const schedule=normalizeSchedule(b.schedule);
  if(!schedule)return fail("schedule must be an array of up to 21 unique {day:0-6,time:HH:MM,enabled?} entries");
  const sid=id();
  await env.DB.prepare("INSERT INTO v2_channel_schedules(id,channel_id,workspace_id,timezone,schedule_json,enabled) VALUES(?,?,?,?,?,?)").bind(sid,channelId,wid,timezone,JSON.stringify(schedule),b.enabled===false?0:1).run();
  await audit(env,auth.user.id,"channel.schedule.create","channel_schedule",sid);
  return json({ok:true,id:sid,enabled:b.enabled===false?false:true,schedule,externalPublishing:false,note:"Saved channel schedule settings only; no cron publisher or external post is enabled."},201);
}
export async function onRequestPatch({request,env}){
  const auth=await requireUser(request,env);if(auth.response)return auth.response;
  const b=await body(request),sid=text(b?.id,64);
  if(!sid)return fail("Schedule id required");
  const current=await env.DB.prepare("SELECT id,workspace_id,channel_id,timezone,schedule_json,enabled FROM v2_channel_schedules WHERE id=?").bind(sid).first();
  if(!current)return fail("Channel schedule not found",404);
  const m=await member(env,current.workspace_id,auth.user.id);
  if(!m||m.status!=="active"||!await canWriteChannel(env,current.workspace_id,current.channel_id,auth.user.id,m.role))return fail("Channel manager/editor permission required",403);
  const sets=[],values=[];
  if(Object.hasOwn(b,"timezone")){const timezone=text(b.timezone,80);if(!validTimezone(timezone))return fail("Invalid IANA timezone");sets.push("timezone=?");values.push(timezone)}
  if(Object.hasOwn(b,"schedule")){const schedule=normalizeSchedule(b.schedule);if(!schedule)return fail("Invalid weekly schedule");sets.push("schedule_json=?");values.push(JSON.stringify(schedule))}
  if(Object.hasOwn(b,"enabled")){if(typeof b.enabled!=="boolean")return fail("enabled must be boolean");sets.push("enabled=?");values.push(b.enabled?1:0)}
  if(!sets.length)return fail("No editable schedule fields supplied");
  values.push(sid,current.workspace_id);
  await env.DB.prepare("UPDATE v2_channel_schedules SET "+sets.join(",")+" WHERE id=? AND workspace_id=?").bind(...values).run();
  await audit(env,auth.user.id,"channel.schedule.update","channel_schedule",sid);
  return json({ok:true,id:sid,externalPublishing:false});
}
export async function onRequestDelete({request,env}){
  const auth=await requireUser(request,env);if(auth.response)return auth.response;
  const b=await body(request),sid=text(b?.id,64);
  if(!sid)return fail("Schedule id required");
  const current=await env.DB.prepare("SELECT id,workspace_id,channel_id FROM v2_channel_schedules WHERE id=?").bind(sid).first();
  if(!current)return fail("Channel schedule not found",404);
  const m=await member(env,current.workspace_id,auth.user.id);
  if(!m||m.status!=="active"||!await canWriteChannel(env,current.workspace_id,current.channel_id,auth.user.id,m.role))return fail("Channel manager/editor permission required",403);
  await env.DB.prepare("DELETE FROM v2_channel_schedules WHERE id=? AND workspace_id=?").bind(sid,current.workspace_id).run();
  await audit(env,auth.user.id,"channel.schedule.delete","channel_schedule",sid);
  return json({ok:true,id:sid,externalPublishing:false});
}
