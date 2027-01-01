import {json,fail,body,id,text,requireUser,audit} from "../../_v2/shared.js";
const managerRoles=new Set(["owner","admin","manager"]);
async function member(env,wid,uid){return env.DB.prepare("SELECT m.role,w.status FROM v2_workspace_members m JOIN v2_workspaces w ON w.id=m.workspace_id WHERE m.workspace_id=? AND m.user_id=? AND m.status='active'").bind(wid,uid).first()}
export async function onRequestGet({request,env}){
 const auth=await requireUser(request,env);if(auth.response)return auth.response;
 const u=new URL(request.url),wid=text(u.searchParams.get("workspaceId"),64);
 if(!wid)return fail("workspaceId required");
 const m=await member(env,wid,auth.user.id);if(!m||m.status!=="active")return fail("Workspace access denied",403);
 const channelId=text(u.searchParams.get("channelId"),64);
 const sql="SELECT a.id,a.workspace_id,a.channel_id,a.user_id,a.role,a.created_at,u.display_name,u.email,c.name AS channel_name,c.platform FROM v2_channel_assignments a JOIN v2_users u ON u.id=a.user_id JOIN v2_channels c ON c.id=a.channel_id AND c.workspace_id=a.workspace_id WHERE a.workspace_id=?"+(channelId?" AND a.channel_id=?":"")+" ORDER BY c.name,u.display_name";
 const r=channelId?await env.DB.prepare(sql).bind(wid,channelId).all():await env.DB.prepare(sql).bind(wid).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const auth=await requireUser(request,env);if(auth.response)return auth.response;
 const b=await body(request),wid=text(b?.workspaceId,64),channelId=text(b?.channelId,64),userId=text(b?.userId,80),role=text(b?.role,20);
 if(!wid||!channelId||!userId||!["manager","editor","viewer"].includes(role))return fail("workspaceId, channelId, userId and a valid channel role are required");
 const m=await member(env,wid,auth.user.id);if(!m||m.status!=="active"||!managerRoles.has(m.role))return fail("Workspace manager permission required",403);
 const channel=await env.DB.prepare("SELECT id FROM v2_channels WHERE id=? AND workspace_id=?").bind(channelId,wid).first();
 if(!channel)return fail("Channel is outside this workspace",403);
 const target=await member(env,wid,userId);if(!target||target.status!=="active")return fail("Assigned user must be an active member of this workspace",404);
 const aid=id();
 try{await env.DB.prepare("INSERT INTO v2_channel_assignments(id,workspace_id,channel_id,user_id,role,assigned_by) VALUES(?,?,?,?,?,?)").bind(aid,wid,channelId,userId,role,auth.user.id).run()}
 catch{return fail("User is already assigned to this channel; update the existing assignment instead",409)}
 await audit(env,auth.user.id,"channel.assignment.create","channel_assignment",aid);
 return json({ok:true,id:aid,channelId,userId,role},201);
}
export async function onRequestPatch({request,env}){
 const auth=await requireUser(request,env);if(auth.response)return auth.response;
 const b=await body(request),assignmentId=text(b?.id,64),role=text(b?.role,20);
 if(!assignmentId||!["manager","editor","viewer"].includes(role))return fail("Assignment id and valid role required");
 const current=await env.DB.prepare("SELECT workspace_id,user_id FROM v2_channel_assignments WHERE id=?").bind(assignmentId).first();
 if(!current)return fail("Channel assignment not found",404);
 const m=await member(env,current.workspace_id,auth.user.id);if(!m||m.status!=="active"||!managerRoles.has(m.role))return fail("Workspace manager permission required",403);
 await env.DB.prepare("UPDATE v2_channel_assignments SET role=? WHERE id=? AND workspace_id=?").bind(role,assignmentId,current.workspace_id).run();
 await audit(env,auth.user.id,"channel.assignment.update","channel_assignment",assignmentId);
 return json({ok:true,id:assignmentId,role});
}
export async function onRequestDelete({request,env}){
 const auth=await requireUser(request,env);if(auth.response)return auth.response;
 const b=await body(request),assignmentId=text(b?.id,64);
 if(!assignmentId)return fail("Assignment id required");
 const current=await env.DB.prepare("SELECT workspace_id FROM v2_channel_assignments WHERE id=?").bind(assignmentId).first();
 if(!current)return fail("Channel assignment not found",404);
 const m=await member(env,current.workspace_id,auth.user.id);if(!m||m.status!=="active"||!managerRoles.has(m.role))return fail("Workspace manager permission required",403);
 await env.DB.prepare("DELETE FROM v2_channel_assignments WHERE id=? AND workspace_id=?").bind(assignmentId,current.workspace_id).run();
 await audit(env,auth.user.id,"channel.assignment.delete","channel_assignment",assignmentId);
 return json({ok:true,id:assignmentId});
}
