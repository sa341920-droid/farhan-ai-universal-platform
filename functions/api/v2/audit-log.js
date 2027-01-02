import {json,fail,requireUser,requireWorkspace} from "../../_v2/shared.js";

const ADMIN_ROLES=new Set(["owner","admin"]);
export async function onRequestGet({request,env}){
 const auth=await requireUser(request,env);if(auth.response)return auth.response;
 const access=await requireWorkspace(request,env,auth.user);if(access.response)return access.response;
 if(!ADMIN_ROLES.has(access.workspaceRole))return fail("Workspace owner/admin permission required",403);
 const url=new URL(request.url);
 const rawLimit=Number(url.searchParams.get("limit")||50);
 const rawOffset=Number(url.searchParams.get("offset")||0);
 const limit=Number.isFinite(rawLimit)?Math.min(100,Math.max(1,Math.trunc(rawLimit))):50;
 const offset=Number.isFinite(rawOffset)?Math.min(5000,Math.max(0,Math.trunc(rawOffset))):0;
 const action=String(url.searchParams.get("action")||"").trim().slice(0,120);
 const entityType=String(url.searchParams.get("entity_type")||"").trim().slice(0,120);
 let sql="SELECT id,user_id,action,entity_type,entity_id,created_at FROM v2_workspace_audit_log WHERE workspace_id=?";
 const args=[access.workspaceId];
 if(action){sql+=" AND action=?";args.push(action)}
 if(entityType){sql+=" AND entity_type=?";args.push(entityType)}
 sql+=" ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?";
 args.push(limit,offset);
 const result=await env.DB.prepare(sql).bind(...args).all();
 return json({ok:true,workspace_id:access.workspaceId,events:result.results||[],page:{limit,offset,returned:(result.results||[]).length},note:"Only workspace-scoped events recorded after migration 0207 are shown. Historical global audit rows are excluded because their workspace cannot be reliably identified."});
}
