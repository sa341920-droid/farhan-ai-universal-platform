import {json,fail,body,text,requireUser,requireWorkspace,audit} from "../../_v2/shared.js";

export async function onRequestGet({request,env}){
  const auth=await requireUser(request,env);
  if(auth.response)return auth.response;
  const access=await requireWorkspace(request,env,auth.user);
  if(access.response)return access.response;
  const result=await env.DB.prepare(
    "SELECT u.id AS user_id,u.display_name,u.email,m.role,m.status,m.created_at FROM v2_workspace_members m JOIN v2_users u ON u.id=m.user_id WHERE m.workspace_id=? ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'manager' THEN 2 WHEN 'editor' THEN 3 ELSE 4 END,u.display_name"
  ).bind(access.workspaceId).all();
  return json({ok:true,workspace:{id:access.workspaceId,name:access.workspace.name,role:access.workspaceRole},items:result.results||[]});
}

export async function onRequestPatch({request,env}){
  const auth=await requireUser(request,env);
  if(auth.response)return auth.response;
  const access=await requireWorkspace(request,env,auth.user);
  if(access.response)return access.response;
  if(access.workspaceRole!=="owner")return fail("Only workspace owner can change member roles",403);
  const b=await body(request),userId=text(b?.user_id,80),role=text(b?.role,20);
  if(!userId||!["admin","manager","editor","viewer"].includes(role))return fail("Member and valid role required");
  const member=await env.DB.prepare("SELECT role,status FROM v2_workspace_members WHERE workspace_id=? AND user_id=?").bind(access.workspaceId,userId).first();
  if(!member||member.status!=="active")return fail("Active workspace member not found",404);
  if(member.role==="owner")return fail("Workspace owner role cannot be changed here",403);
  await env.DB.prepare("UPDATE v2_workspace_members SET role=? WHERE workspace_id=? AND user_id=?").bind(role,access.workspaceId,userId).run();
  await audit(env,auth.user.id,"workspace.member.role.update","workspace_member",userId);
  return json({ok:true,user_id:userId,role});
}
