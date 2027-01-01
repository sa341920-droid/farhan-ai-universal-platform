import {json,fail,body,id,text,requireUser,audit} from "../../../_v2/shared.js";
async function member(env,wid,uid){return env.DB.prepare("SELECT m.role,w.status FROM v2_workspace_members m JOIN v2_workspaces w ON w.id=m.workspace_id WHERE m.workspace_id=? AND m.user_id=? AND m.status='active'").bind(wid,uid).first()}
const managers=new Set(["owner","admin","manager"]),writers=new Set(["owner","admin","manager","editor"]);
async function channelAllowed(env,wid,cid,uid,role,review=false){
 if(!cid||managers.has(role))return true;
 const ch=await env.DB.prepare("SELECT id FROM v2_channels WHERE id=? AND workspace_id=?").bind(cid,wid).first();if(!ch)return false;
 const assigned=await env.DB.prepare("SELECT role FROM v2_channel_assignments WHERE workspace_id=? AND channel_id=? AND user_id=?").bind(wid,cid,uid).first();
 return review?assigned?.role==="manager":!!assigned&&["manager","editor"].includes(assigned.role);
}
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const u=new URL(request.url),wid=text(u.searchParams.get("workspaceId"),64);if(!wid)return fail("workspaceId required");
 const m=await member(env,wid,a.user.id);if(!m||m.status!=="active")return fail("Workspace access denied",403);
 const sql="SELECT ap.*,c.title AS content_title,c.content_type,c.status AS content_status,req.display_name AS requester_name,rev.display_name AS reviewer_name FROM v2_creator_approvals ap JOIN v2_creator_content c ON c.id=ap.content_id LEFT JOIN v2_users req ON req.id=ap.requested_by LEFT JOIN v2_users rev ON rev.id=ap.reviewed_by WHERE ap.workspace_id=?"+(managers.has(m.role)?"":" AND (c.channel_id IS NULL OR NOT EXISTS (SELECT 1 FROM v2_channel_assignments ax WHERE ax.workspace_id=c.workspace_id AND ax.channel_id=c.channel_id) OR EXISTS (SELECT 1 FROM v2_channel_assignments aa WHERE aa.workspace_id=c.workspace_id AND aa.channel_id=c.channel_id AND aa.user_id=?))")+" ORDER BY ap.created_at DESC LIMIT 300";
 const r=managers.has(m.role)?await env.DB.prepare(sql).bind(wid).all():await env.DB.prepare(sql).bind(wid,a.user.id).all();return json({ok:true,items:r.results});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const b=await body(request),cid=text(b?.contentId,64);if(!cid)return fail("contentId required");
 const c=await env.DB.prepare("SELECT id,workspace_id,status,channel_id FROM v2_creator_content WHERE id=?").bind(cid).first();if(!c)return fail("Content not found",404);
 const m=await member(env,c.workspace_id,a.user.id);if(!m||m.status!=="active"||!writers.has(m.role)||!await channelAllowed(env,c.workspace_id,c.channel_id,a.user.id,m.role))return fail("Channel manager/editor permission required",403);
 if(!["idea","brief","draft"].includes(c.status))return fail("Only idea, brief or draft content can be submitted for review");
 const pending=await env.DB.prepare("SELECT id FROM v2_creator_approvals WHERE content_id=? AND status='pending'").bind(cid).first();if(pending)return fail("A review request is already pending",409);
 const aid=id();await env.DB.batch([env.DB.prepare("INSERT INTO v2_creator_approvals(id,workspace_id,content_id,requested_by,request_note) VALUES(?,?,?,?,?)").bind(aid,c.workspace_id,cid,a.user.id,text(b.note,2000)),env.DB.prepare("UPDATE v2_creator_content SET status='review',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('idea','brief','draft')").bind(cid)]);
 await audit(env,a.user.id,"creator.approval.request","creator_approval",aid);return json({ok:true,id:aid,status:"pending",contentStatus:"review"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const b=await body(request),aid=text(b?.id,64),decision=text(b?.status,20),note=text(b?.review_note,2000);if(!aid||!["approved","rejected"].includes(decision))return fail("Approval id and approved/rejected decision required");
 const ap=await env.DB.prepare("SELECT * FROM v2_creator_approvals WHERE id=?").bind(aid).first();if(!ap)return fail("Approval request not found",404);
 const content=await env.DB.prepare("SELECT channel_id FROM v2_creator_content WHERE id=? AND workspace_id=?").bind(ap.content_id,ap.workspace_id).first();
 const m=await member(env,ap.workspace_id,a.user.id);if(!m||m.status!=="active"||!await channelAllowed(env,ap.workspace_id,content?.channel_id,a.user.id,m.role,true))return fail("Workspace or assigned channel manager review permission required",403);
 if(ap.status!=="pending")return fail("Approval request is no longer pending",409);
 const contentStatus=decision==="approved"?"approved":"draft";
 await env.DB.batch([env.DB.prepare("UPDATE v2_creator_approvals SET status=?,reviewed_by=?,review_note=?,reviewed_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'").bind(decision,a.user.id,note,aid),env.DB.prepare("UPDATE v2_creator_content SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=? AND status='review'").bind(contentStatus,ap.content_id,ap.workspace_id)]);
 await audit(env,a.user.id,"creator.approval."+decision,"creator_approval",aid);return json({ok:true,id:aid,status:decision,contentStatus,externalPublishing:false});
}
