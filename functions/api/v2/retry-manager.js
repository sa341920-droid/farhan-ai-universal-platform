import {json,fail,body,id,requireUser,requireWorkspace,requireWorkspacePermission,requireFeature,audit,workspaceAudit} from "../../_v2/shared.js";

const ADMIN_ROLES=new Set(["owner","admin"]);
const SOURCE_TYPES=new Set(["scheduled_task","event_trigger","webhook"]);
async function context(request,env){
 const auth=await requireUser(request,env);if(auth.response)return{response:auth.response};
 const membership=await requireWorkspace(request,env,auth.user);if(membership.response)return{response:membership.response};
 return{user:auth.user,...membership};
}
export async function onRequestGet({request,env}){
 const ctx=await context(request,env);if(ctx.response)return ctx.response;
 const result=await env.DB.prepare("SELECT id,source_type,source_id,attempt_number,max_attempts,status,error_code,error_message,retry_at,created_at,updated_at FROM v2_automation_failures WHERE workspace_id=? ORDER BY created_at DESC LIMIT 100").bind(ctx.workspaceId).all();
 return json({ok:true,failures:result.results||[]});
}
export async function onRequestPost({request,env}){
 const ctx=await context(request,env);if(ctx.response)return ctx.response;
 const permission=await requireWorkspacePermission(env,ctx.workspaceId,ctx.workspaceRole,"automation.manage");if(permission)return permission;
 const data=await body(request);if(!data||typeof data!=="object"||Array.isArray(data))return fail("Valid JSON body required",400);
 if(data.action==="record_failure"){
  const disabled=await requireFeature(env,ctx.workspaceId,"retry_and_failure_manager");if(disabled)return disabled;
  if(!SOURCE_TYPES.has(data.source_type)||typeof data.source_id!=="string"||!data.source_id.trim())return fail("Valid source_type and source_id are required",400);
  const maxAttempts=Math.min(10,Math.max(1,Number.isInteger(data.max_attempts)?data.max_attempts:3));
  const attempt=Math.min(maxAttempts,Math.max(1,Number.isInteger(data.attempt_number)?data.attempt_number:1));
  const failureId=id(),code=String(data.error_code||"").slice(0,80),message=String(data.error_message||"").slice(0,1000);
  await env.DB.prepare("INSERT INTO v2_automation_failures(id,workspace_id,source_type,source_id,attempt_number,max_attempts,error_code,error_message,created_by) VALUES(?,?,?,?,?,?,?,?,?)").bind(failureId,ctx.workspaceId,data.source_type,data.source_id.trim().slice(0,120),attempt,maxAttempts,code,message,ctx.user.id).run();
  await workspaceAudit(env,ctx.workspaceId,ctx.user.id,"automation_failure_recorded","automation_failure",failureId);
  return json({ok:true,id:failureId,status:"failed"});
 }
 if(data.action==="schedule_retry"){
  const disabled=await requireFeature(env,ctx.workspaceId,"retry_and_failure_manager");if(disabled)return disabled;
  if(typeof data.id!=="string"||!data.id.trim())return fail("failure id is required",400);
  const row=await env.DB.prepare("SELECT id,attempt_number,max_attempts,status FROM v2_automation_failures WHERE id=? AND workspace_id=?").bind(data.id,ctx.workspaceId).first();
  if(!row)return fail("Failure record not found",404);
  if(row.status!=="failed")return fail("Only failed records can be retried",409);
  if(row.attempt_number>=row.max_attempts){
   await env.DB.prepare("UPDATE v2_automation_failures SET status='abandoned',updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(data.id,ctx.workspaceId).run();
   return fail("Maximum retry attempts reached; record marked abandoned",409);
  }
  const delaySeconds=Math.min(3600,60*Math.pow(2,row.attempt_number-1));
  const retryAt=new Date(Date.now()+delaySeconds*1000).toISOString();
  await env.DB.prepare("UPDATE v2_automation_failures SET status='retry_queued',retry_at=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=? AND status='failed'").bind(retryAt,data.id,ctx.workspaceId).run();
  await workspaceAudit(env,ctx.workspaceId,ctx.user.id,"automation_retry_queued","automation_failure",data.id);
  return json({ok:true,id:data.id,status:"retry_queued",retry_at:retryAt,execution:"dispatcher_not_configured"});
 }
 return fail("Unsupported action. Use record_failure or schedule_retry.",400);
}
