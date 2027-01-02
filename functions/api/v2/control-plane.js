import {json,fail,body,id,requireUser,requireWorkspace,audit,workspaceAudit} from "../../_v2/shared.js";

const OWNER_ROLES = new Set(["owner","admin"]);
const FEATURE_KEY = /^[a-z][a-z0-9_]{1,79}$/;

async function context(request,env){
  const auth=await requireUser(request,env);
  if(auth.response)return {response:auth.response};
  const membership=await requireWorkspace(request,env,auth.user);
  if(membership.response)return {response:membership.response};
  return {user:auth.user,...membership};
}

export async function onRequestGet({request,env}){
  const ctx=await context(request,env);
  if(ctx.response)return ctx.response;
  const [stop,flags]=await Promise.all([
    env.DB.prepare("SELECT enabled,reason,changed_by,changed_at FROM v2_workspace_emergency_stops WHERE workspace_id=?").bind(ctx.workspaceId).first(),
    env.DB.prepare("SELECT feature_key,enabled,changed_at FROM v2_workspace_feature_flags WHERE workspace_id=? ORDER BY feature_key").bind(ctx.workspaceId).all()
  ]);
  return json({ok:true,workspace_id:ctx.workspaceId,emergency_stop:{enabled:Boolean(stop?.enabled),reason:stop?.reason||"",changed_at:stop?.changed_at||null},feature_flags:(flags.results||[]).map(x=>({...x,enabled:Boolean(x.enabled)}))});
}

export async function onRequestPost({request,env}){
  const ctx=await context(request,env);
  if(ctx.response)return ctx.response;
  if(!OWNER_ROLES.has(ctx.workspaceRole))return fail("Only workspace owner or admin can change operational controls",403);
  const data=await body(request);
  if(!data||typeof data!=="object")return fail("Valid JSON body required",400);

  if(data.action==="emergency_stop"){
    if(typeof data.enabled!=="boolean")return fail("enabled must be a boolean",400);
    const reason=String(data.reason||"").trim().slice(0,500);
    await env.DB.prepare(
      "INSERT INTO v2_workspace_emergency_stops(workspace_id,enabled,reason,changed_by,changed_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(workspace_id) DO UPDATE SET enabled=excluded.enabled,reason=excluded.reason,changed_by=excluded.changed_by,changed_at=CURRENT_TIMESTAMP"
    ).bind(ctx.workspaceId,data.enabled?1:0,reason,ctx.user.id).run();
    await workspaceAudit(env,ctx.workspaceId,ctx.user.id,data.enabled?"emergency_stop_enabled":"emergency_stop_disabled","workspace",ctx.workspaceId);
    return json({ok:true,action:data.action,enabled:data.enabled});
  }

  if(data.action==="feature_flag"){
    const key=String(data.feature_key||"");
    if(!FEATURE_KEY.test(key))return fail("feature_key must use lowercase letters, numbers and underscores",400);
    if(typeof data.enabled!=="boolean")return fail("enabled must be a boolean",400);
    await env.DB.prepare(
      "INSERT INTO v2_workspace_feature_flags(workspace_id,feature_key,enabled,changed_by,changed_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(workspace_id,feature_key) DO UPDATE SET enabled=excluded.enabled,changed_by=excluded.changed_by,changed_at=CURRENT_TIMESTAMP"
    ).bind(ctx.workspaceId,key,data.enabled?1:0,ctx.user.id).run();
    await workspaceAudit(env,ctx.workspaceId,ctx.user.id,data.enabled?"feature_enabled":"feature_disabled",key,ctx.workspaceId);
    return json({ok:true,action:data.action,feature_key:key,enabled:data.enabled});
  }

  return fail("Unsupported action. Use emergency_stop or feature_flag.",400);
}
