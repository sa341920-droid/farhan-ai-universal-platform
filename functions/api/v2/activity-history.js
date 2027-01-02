import {json,fail,text,requireUser,requireWorkspace} from "../../_v2/shared.js";
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const u=new URL(request.url),action=text(u.searchParams.get("action"),100),entityType=text(u.searchParams.get("entity_type"),60),limitRaw=Number(u.searchParams.get("limit")||100);
 const limit=Number.isInteger(limitRaw)?Math.max(1,Math.min(500,limitRaw)):100;
 let sql="SELECT id,action,entity_type,entity_id,created_at FROM v2_audit_log WHERE user_id=?";
 const args=[a.user.id];if(action){sql+=" AND action LIKE ?";args.push("%"+action+"%")}if(entityType){sql+=" AND entity_type=?";args.push(entityType)}sql+=" ORDER BY created_at DESC LIMIT ?";
 args.push(limit);
 const r=await env.DB.prepare(sql).bind(...args).all();
 return json({ok:true,scope:"current_user_only",workspace:w.workspace,items:r.results||[]});
}
