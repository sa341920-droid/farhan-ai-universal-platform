import {json,fail,body,requireUser,requireWorkspace,requireWorkspacePermission,audit,workspaceAudit} from "../../_v2/shared.js";

const ADMIN_ROLES=new Set(["owner","admin"]);
const KEY=/^[a-z][a-z0-9_.-]{1,79}$/;
const MAX_VALUE_BYTES=8192;
function isPlainObject(value){return value!==null&&typeof value==="object"&&!Array.isArray(value);}
async function context(request,env){
  const auth=await requireUser(request,env);if(auth.response)return{response:auth.response};
  const membership=await requireWorkspace(request,env,auth.user);if(membership.response)return{response:membership.response};
  return{user:auth.user,...membership};
}
export async function onRequestGet({request,env}){
  const ctx=await context(request,env);if(ctx.response)return ctx.response;
  const result=await env.DB.prepare("SELECT setting_key,setting_value_json,updated_at FROM v2_workspace_settings WHERE workspace_id=? ORDER BY setting_key").bind(ctx.workspaceId).all();
  const settings={};
  for(const row of result.results||[]){try{settings[row.setting_key]=JSON.parse(row.setting_value_json)}catch{settings[row.setting_key]=null}}
  return json({ok:true,workspace_id:ctx.workspaceId,settings});
}
export async function onRequestPut({request,env}){
  const ctx=await context(request,env);if(ctx.response)return ctx.response;
  const permission=await requireWorkspacePermission(env,ctx.workspaceId,ctx.workspaceRole,"settings.manage");if(permission)return permission;
  const data=await body(request);
  if(!isPlainObject(data)||!isPlainObject(data.settings))return fail("settings must be a JSON object",400);
  const entries=Object.entries(data.settings);
  if(entries.length<1||entries.length>50)return fail("Provide between 1 and 50 settings",400);
  const invalid=entries.find(([key,value])=>!KEY.test(key)||value===undefined||typeof value==="function");
  if(invalid)return fail("Invalid setting key or value",400);
  const serialized=entries.map(([key,value])=>[key,JSON.stringify(value)]);
  if(serialized.some(([,value])=>value===undefined||new TextEncoder().encode(value).length>MAX_VALUE_BYTES))return fail("Each setting must be valid JSON and no larger than 8 KB",400);
  const statements=serialized.map(([key,value])=>env.DB.prepare(
    "INSERT INTO v2_workspace_settings(workspace_id,setting_key,setting_value_json,updated_by,updated_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(workspace_id,setting_key) DO UPDATE SET setting_value_json=excluded.setting_value_json,updated_by=excluded.updated_by,updated_at=CURRENT_TIMESTAMP"
  ).bind(ctx.workspaceId,key,value,ctx.user.id));
  await env.DB.batch(statements);
  await workspaceAudit(env,ctx.workspaceId,ctx.user.id,"workspace_settings_updated","workspace",ctx.workspaceId);
  return json({ok:true,updated:serialized.length});
}
