import {json,requireUser,requireWorkspace} from "../../_v2/shared.js";

export async function onRequestGet({request,env}){
  const auth=await requireUser(request,env);
  if(auth.response)return auth.response;
  const access=await requireWorkspace(request,env,auth.user);
  if(access.response)return access.response;
  const result=await env.DB.prepare(
    "SELECT u.display_name,m.role,m.status,m.created_at FROM v2_workspace_members m JOIN v2_users u ON u.id=m.user_id WHERE m.workspace_id=? ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'manager' THEN 2 WHEN 'editor' THEN 3 ELSE 4 END,u.display_name"
  ).bind(access.workspaceId).all();
  return json({ok:true,workspace:{id:access.workspaceId,name:access.workspace.name,role:access.workspaceRole},items:result.results||[]});
}
