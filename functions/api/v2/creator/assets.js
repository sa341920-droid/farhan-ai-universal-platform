import {json,fail,body,id,text,requireUser,audit} from "../../../_v2/shared.js";
async function member(env,wid,uid){return env.DB.prepare("SELECT m.role,w.status FROM v2_workspace_members m JOIN v2_workspaces w ON w.id=m.workspace_id WHERE m.workspace_id=? AND m.user_id=? AND m.status='active'").bind(wid,uid).first()}
const managers=new Set(["owner","admin","manager"]),writers=new Set(["manager","editor"]);
const kinds=new Set(["image","video","audio","document","thumbnail","other"]),rights=new Set(["needs_review","owned","licensed","public_domain","permission_granted","restricted"]);
async function channelAllowed(env,wid,cid,uid,role,write=false){
 if(!cid)return !write||managers.has(role)||role==="editor";
 const channel=await env.DB.prepare("SELECT id FROM v2_channels WHERE id=? AND workspace_id=?").bind(cid,wid).first();if(!channel)return false;
 if(managers.has(role))return true;
 const assignment=await env.DB.prepare("SELECT role FROM v2_channel_assignments WHERE workspace_id=? AND channel_id=? AND user_id=?").bind(wid,cid,uid).first();
 return write?!!assignment&&writers.has(assignment.role):!await env.DB.prepare("SELECT id FROM v2_channel_assignments WHERE workspace_id=? AND channel_id=?").bind(wid,cid).first()||!!assignment;
}
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const u=new URL(request.url),wid=text(u.searchParams.get("workspaceId"),64);if(!wid)return fail("workspaceId required");
 const m=await member(env,wid,a.user.id);if(!m||m.status!=="active")return fail("Workspace access denied",403);
 const sql="SELECT x.*,ch.name AS channel_name FROM v2_creator_assets x LEFT JOIN v2_channels ch ON ch.id=x.channel_id WHERE x.workspace_id=?"+(managers.has(m.role)?"":" AND (x.channel_id IS NULL OR NOT EXISTS (SELECT 1 FROM v2_channel_assignments ax WHERE ax.workspace_id=x.workspace_id AND ax.channel_id=x.channel_id) OR EXISTS (SELECT 1 FROM v2_channel_assignments aa WHERE aa.workspace_id=x.workspace_id AND aa.channel_id=x.channel_id AND aa.user_id=?))")+" ORDER BY x.created_at DESC LIMIT 300";
 const r=managers.has(m.role)?await env.DB.prepare(sql).bind(wid).all():await env.DB.prepare(sql).bind(wid,a.user.id).all();
 return json({ok:true,items:r.results,note:"Metadata only; upload/storage integration is not enabled."});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const b=await body(request),wid=text(b?.workspaceId,64),name=text(b?.asset_name,200),kind=text(b?.asset_type||"other",20),rightsStatus=text(b?.rights_status||"needs_review",30);
 if(!wid||!name||!kinds.has(kind)||!rights.has(rightsStatus))return fail("workspaceId, asset name, valid type and rights status required");
 const m=await member(env,wid,a.user.id);if(!m||m.status!=="active"||!["owner","admin","manager","editor"].includes(m.role))return fail("Workspace editor permission required",403);
 const brand=text(b.brand_id,64)||null,channel=text(b.channel_id,64)||null;
 if(brand&&!await env.DB.prepare("SELECT id FROM v2_brands WHERE id=? AND workspace_id=?").bind(brand,wid).first())return fail("Brand is outside this workspace",403);
 if(channel&&!await channelAllowed(env,wid,channel,a.user.id,m.role,true))return fail("Channel manager/editor permission required",403);
 const aid=id(),size=b.file_size==null?null:Number(b.file_size);if(size!==null&&(!Number.isSafeInteger(size)||size<0))return fail("file_size must be a non-negative integer");
 await env.DB.prepare("INSERT INTO v2_creator_assets(id,workspace_id,brand_id,channel_id,asset_name,asset_type,source_url,storage_key,mime_type,file_size,rights_status,rights_notes,attribution,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(aid,wid,brand,channel,name,kind,text(b.source_url,2000)||null,text(b.storage_key,500)||null,text(b.mime_type,120)||null,size,rightsStatus,text(b.rights_notes,3000),text(b.attribution,1000),a.user.id).run();
 await audit(env,a.user.id,"creator.asset.register","creator_asset",aid);return json({ok:true,id:aid,uploaded:false,rights_status:rightsStatus,channelId:channel},201);
}
