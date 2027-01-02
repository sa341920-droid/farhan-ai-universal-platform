import {json,fail,text,requireUser,requireWorkspace} from "../../_v2/shared.js";
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!["owner","manager","admin"].includes(w.workspaceRole))return fail("Owner or manager permission required",403);
 const u=new URL(request.url),action=text(u.searchParams.get("action"),100),entityType=text(u.searchParams.get("entity_type"),80),limit=Math.min(Math.max(Number(u.searchParams.get("limit")||100),1),500);
 let sql="SELECT l.id,l.user_id,u.email actor_email,l.action,l.entity_type,l.entity_id,l.created_at FROM v2_audit_log l LEFT JOIN v2_users u ON u.id=l.user_id WHERE l.user_id IN (SELECT user_id FROM v2_workspace_members WHERE workspace_id=? AND status='active')";
 const args=[w.workspaceId];
 if(action){sql+=" AND l.action LIKE ?";args.push("%"+action+"%")}
 if(entityType){sql+=" AND l.entity_type=?";args.push(entityType)}
 sql+=" ORDER BY l.created_at DESC LIMIT ?";args.push(limit);
 const r=await env.DB.prepare(sql).bind(...args).all();
 return json({ok:true,items:r.results||[],limit});
}
