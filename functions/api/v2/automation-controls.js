import {json,fail,body,id,requireUser,requireWorkspace,requireWorkspacePermission,requireFeature,audit,workspaceAudit} from "../../_v2/shared.js";

const ADMIN_ROLES=new Set(["owner","admin"]);
const KEY=/^[a-z][a-z0-9_.-]{1,99}$/;
async function context(request,env){
  const auth=await requireUser(request,env);if(auth.response)return{response:auth.response};
  const membership=await requireWorkspace(request,env,auth.user);if(membership.response)return{response:membership.response};
  return{user:auth.user,...membership};
}
function validJsonObject(value){return value&&typeof value==="object"&&!Array.isArray(value);}
function validHttpsUrl(value){
  try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&u.hostname&&!["localhost","127.0.0.1","::1"].includes(u.hostname.toLowerCase())}catch{return false}
}
export async function onRequestGet({request,env}){
  const ctx=await context(request,env);if(ctx.response)return ctx.response;
  const [tasks,triggers,webhooks]=await Promise.all([
    env.DB.prepare("SELECT id,task_type,payload_json,run_at,status,created_at FROM v2_scheduled_tasks WHERE workspace_id=? ORDER BY run_at LIMIT 100").bind(ctx.workspaceId).all(),
    env.DB.prepare("SELECT id,event_key,conditions_json,action_key,enabled,created_at,updated_at FROM v2_event_triggers WHERE workspace_id=? ORDER BY created_at DESC LIMIT 100").bind(ctx.workspaceId).all(),
    env.DB.prepare("SELECT id,event_key,endpoint_url,status,created_at,updated_at FROM v2_webhook_subscriptions WHERE workspace_id=? ORDER BY created_at DESC LIMIT 100").bind(ctx.workspaceId).all()
  ]);
  return json({ok:true,scheduled_tasks:tasks.results||[],event_triggers:triggers.results||[],webhooks:webhooks.results||[],note:"These are configuration records; task execution and webhook delivery require separately deployed workers."});
}
export async function onRequestPost({request,env}){
  const ctx=await context(request,env);if(ctx.response)return ctx.response;
  const permission=await requireWorkspacePermission(env,ctx.workspaceId,ctx.workspaceRole,"automation.manage");if(permission)return permission;
  const data=await body(request);if(!validJsonObject(data))return fail("Valid JSON body required",400);
  if(data.action==="schedule_task"){
    const disabled=await requireFeature(env,ctx.workspaceId,"scheduled_task_manager");if(disabled)return disabled;
    if(!KEY.test(String(data.task_type||"")))return fail("Invalid task_type",400);
    if(!validJsonObject(data.payload||{}))return fail("payload must be a JSON object",400);
    const runAt=Date.parse(data.run_at);
    if(!Number.isFinite(runAt)||runAt<Date.now()-60000)return fail("run_at must be a valid future timestamp",400);
    const taskId=id(),idem=data.idempotency_key?String(data.idempotency_key).slice(0,120):null;
    await env.DB.prepare("INSERT INTO v2_scheduled_tasks(id,workspace_id,task_type,payload_json,run_at,idempotency_key,created_by) VALUES(?,?,?,?,?,?,?)").bind(taskId,ctx.workspaceId,data.task_type,JSON.stringify(data.payload||{}),new Date(runAt).toISOString(),idem,ctx.user.id).run();
    await workspaceAudit(env,ctx.workspaceId,ctx.user.id,"scheduled_task_created","scheduled_task",taskId);
    return json({ok:true,id:taskId,status:"pending",execution:"not_configured"});
  }
  if(data.action==="create_trigger"){
    const disabled=await requireFeature(env,ctx.workspaceId,"trigger_and_event_manager");if(disabled)return disabled;
    if(!KEY.test(String(data.event_key||""))||!KEY.test(String(data.action_key||"")))return fail("Invalid event_key or action_key",400);
    if(!validJsonObject(data.conditions||{}))return fail("conditions must be a JSON object",400);
    const triggerId=id();
    await env.DB.prepare("INSERT INTO v2_event_triggers(id,workspace_id,event_key,conditions_json,action_key,enabled,created_by) VALUES(?,?,?,?,?,?,?)").bind(triggerId,ctx.workspaceId,data.event_key,JSON.stringify(data.conditions||{}),data.action_key,data.enabled===true?1:0,ctx.user.id).run();
    await workspaceAudit(env,ctx.workspaceId,ctx.user.id,"event_trigger_created","event_trigger",triggerId);
    return json({ok:true,id:triggerId,enabled:data.enabled===true});
  }
  if(data.action==="create_webhook"){
    const disabled=await requireFeature(env,ctx.workspaceId,"webhook_manager");if(disabled)return disabled;
    if(!KEY.test(String(data.event_key||"")))return fail("Invalid event_key",400);
    if(!validHttpsUrl(String(data.endpoint_url||"")))return fail("endpoint_url must be a valid HTTPS URL",400);
    const webhookId=id();
    await env.DB.prepare("INSERT INTO v2_webhook_subscriptions(id,workspace_id,event_key,endpoint_url,status,created_by) VALUES(?,?,?,?,?,?)").bind(webhookId,ctx.workspaceId,data.event_key,data.endpoint_url,"disabled",ctx.user.id).run();
    await workspaceAudit(env,ctx.workspaceId,ctx.user.id,"webhook_subscription_created","webhook",webhookId);
    return json({ok:true,id:webhookId,status:"disabled",delivery:"not_configured"});
  }
  return fail("Unsupported action. Use schedule_task, create_trigger or create_webhook.",400);
}
