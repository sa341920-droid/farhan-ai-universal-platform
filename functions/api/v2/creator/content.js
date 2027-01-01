import {json,fail,body,id,text,requireUser,audit} from "../../../_v2/shared.js";
async function member(env,wid,uid){return env.DB.prepare("SELECT m.role,w.status FROM v2_workspace_members m JOIN v2_workspaces w ON w.id=m.workspace_id WHERE m.workspace_id=? AND m.user_id=? AND m.status='active'").bind(wid,uid).first()}
const managers=new Set(["owner","admin","manager"]),writers=new Set(["owner","admin","manager","editor"]),channelWriters=new Set(["manager","editor"]);
async function channelAccess(env,wid,cid,uid,workspaceRole,write=false){
 if(!cid)return write?writers.has(workspaceRole):true;
 const ch=await env.DB.prepare("SELECT id FROM v2_channels WHERE id=? AND workspace_id=?").bind(cid,wid).first();if(!ch)return false;
 if(managers.has(workspaceRole))return true;
 const a=await env.DB.prepare("SELECT role FROM v2_channel_assignments WHERE workspace_id=? AND channel_id=? AND user_id=?").bind(wid,cid,uid).first();
 return write?!!a&&channelWriters.has(a.role):!await env.DB.prepare("SELECT id FROM v2_channel_assignments WHERE workspace_id=? AND channel_id=?").bind(wid,cid).first()||!!a;
}
const types=new Set(["post","short_video","long_video","story","reel","article","podcast","email","campaign"]);
const createStatuses=new Set(["idea","brief","draft"]),editableStatuses=new Set(["idea","brief","draft","archived"]);
const fields=["title","content_type","status","objective","audience","language","script_text","caption","hashtags","call_to_action","scheduled_at","published_at","channel_id","brand_id"];
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const u=new URL(request.url),wid=text(u.searchParams.get("workspaceId"),64);if(!wid)return fail("workspaceId required");
 const m=await member(env,wid,a.user.id);if(!m||m.status!=="active")return fail("Workspace access denied",403);
 const sql="SELECT c.*,b.name AS brand_name,ch.name AS channel_name FROM v2_creator_content c LEFT JOIN v2_brands b ON b.id=c.brand_id LEFT JOIN v2_channels ch ON ch.id=c.channel_id WHERE c.workspace_id=?"+(managers.has(m.role)?"":" AND (c.channel_id IS NULL OR NOT EXISTS (SELECT 1 FROM v2_channel_assignments ax WHERE ax.workspace_id=c.workspace_id AND ax.channel_id=c.channel_id) OR EXISTS (SELECT 1 FROM v2_channel_assignments a WHERE a.workspace_id=c.workspace_id AND a.channel_id=c.channel_id AND a.user_id=?))")+" ORDER BY c.updated_at DESC LIMIT 300";
 const r=managers.has(m.role)?await env.DB.prepare(sql).bind(wid).all():await env.DB.prepare(sql).bind(wid,a.user.id).all();return json({ok:true,items:r.results,mode:"content_workflow_no_external_publishing"});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const b=await body(request),wid=text(b?.workspaceId,64),title=text(b?.title,200),type=text(b?.content_type||"post",30),status=text(b?.status||"idea",20);
 if(!wid||!title||!types.has(type)||!createStatuses.has(status))return fail("workspaceId, title and valid content type/status required");
 const m=await member(env,wid,a.user.id);if(!m||m.status!=="active"||!writers.has(m.role))return fail("Workspace editor permission required",403);
 const brand=text(b.brand_id,64)||null,channel=text(b.channel_id,64)||null;
 if(brand&&!await env.DB.prepare("SELECT id FROM v2_brands WHERE id=? AND workspace_id=?").bind(brand,wid).first())return fail("Brand is outside this workspace",403);
 if(channel&&!await channelAccess(env,wid,channel,a.user.id,m.role,true))return fail("Channel manager/editor permission required",403);
 const cid=id();await env.DB.prepare("INSERT INTO v2_creator_content(id,workspace_id,brand_id,channel_id,title,content_type,status,objective,audience,language,script_text,caption,hashtags,call_to_action,scheduled_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(cid,wid,brand,channel,title,type,status,text(b.objective,1000),text(b.audience,1000),text(b.language||"en",20),text(b.script_text,20000),text(b.caption,5000),text(b.hashtags,1000),text(b.call_to_action,500),text(b.scheduled_at,80)||null,a.user.id).run();
 await audit(env,a.user.id,"creator.content.create","creator_content",cid);return json({ok:true,id:cid,status,externalPublishing:false},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const b=await body(request),cid=text(b?.id,64);if(!cid)return fail("Content id required");
 const cur=await env.DB.prepare("SELECT workspace_id,channel_id FROM v2_creator_content WHERE id=?").bind(cid).first();if(!cur)return fail("Content not found",404);
 const m=await member(env,cur.workspace_id,a.user.id);if(!m||m.status!=="active"||!writers.has(m.role))return fail("Workspace editor permission required",403);
 if(!await channelAccess(env,cur.workspace_id,cur.channel_id,a.user.id,m.role,true))return fail("Channel manager/editor permission required",403);
 if(Object.hasOwn(b,"status")&&!editableStatuses.has(text(b.status,20)))return fail("Review, approval and scheduling states can only be changed by their workflow");
 if(Object.hasOwn(b,"content_type")&&!types.has(text(b.content_type,30)))return fail("Invalid content type");
 const sets=[],vals=[];
 for(const k of fields){if(Object.hasOwn(b,k)){
  if(k==="brand_id"&&b[k]&&!await env.DB.prepare("SELECT id FROM v2_brands WHERE id=? AND workspace_id=?").bind(text(b[k],64),cur.workspace_id).first())return fail("Brand is outside this workspace",403);
  if(k==="channel_id"&&b[k]&&!await channelAccess(env,cur.workspace_id,text(b[k],64),a.user.id,m.role,true))return fail("Channel manager/editor permission required",403);
  sets.push(k+"=?");vals.push(text(b[k],k==="script_text"?20000:k==="caption"?5000:2000)||null);
 }}
 if(!sets.length)return fail("No editable fields supplied");sets.push("updated_at=CURRENT_TIMESTAMP");vals.push(cid,cur.workspace_id);
 await env.DB.prepare("UPDATE v2_creator_content SET "+sets.join(",")+" WHERE id=? AND workspace_id=?").bind(...vals).run();await audit(env,a.user.id,"creator.content.update","creator_content",cid);return json({ok:true,id:cid});
}
