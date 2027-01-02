import {json,fail,body,requireUser,requireWorkspace,audit,workspaceAudit} from "../../_v2/shared.js";
const ROLES=new Set(["admin","manager","editor","viewer"]);
const KEYS=new Set(["products.read","products.write","customers.read","customers.write","orders.read","orders.write","ledger.read","ledger.write","ledger.verify","automation.manage","settings.manage"]);
async function context(request,env){
 const auth=await requireUser(request,env);if(auth.response)return{response:auth.response};
 const access=await requireWorkspace(request,env,auth.user);if(access.response)return{response:access.response};
 return{user:auth.user,...access};
}
export async function onRequestGet({request,env}){
 const ctx=await context(request,env);if(ctx.response)return ctx.response;
 if(!["owner","admin"].includes(ctx.workspaceRole))return fail("Workspace owner/admin permission required",403);
 const r=await env.DB.prepare("SELECT role,permission_key,allowed,updated_at FROM v2_workspace_role_permissions WHERE workspace_id=? ORDER BY role,permission_key").bind(ctx.workspaceId).all();
 return json({ok:true,workspace_id:ctx.workspaceId,roles:[...ROLES],permissions:[...KEYS],overrides:(r.results||[]).map(x=>({...x,allowed:Boolean(x.allowed)})),defaults:{admin:"All permissions",manager:"Business read/write; no team/settings/automation administration",editor:"Business read/write; ledger read only",viewer:"Read only"}});
}
export async function onRequestPost({request,env}){
 const ctx=await context(request,env);if(ctx.response)return ctx.response;
 if(ctx.workspaceRole!=="owner")return fail("Only workspace owner can change role permissions",403);
 const data=await body(request);
 if(!data||typeof data!=="object"||!ROLES.has(data.role)||!KEYS.has(data.permission_key)||typeof data.allowed!=="boolean")return fail("Valid role, permission_key and allowed boolean required",400);
 await env.DB.prepare("INSERT INTO v2_workspace_role_permissions(workspace_id,role,permission_key,allowed,changed_by,updated_at) VALUES(?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(workspace_id,role,permission_key) DO UPDATE SET allowed=excluded.allowed,changed_by=excluded.changed_by,updated_at=CURRENT_TIMESTAMP").bind(ctx.workspaceId,data.role,data.permission_key,data.allowed?1:0,ctx.user.id).run();
 await workspaceAudit(env,ctx.workspaceId,ctx.user.id,"workspace.permission.updated",data.permission_key,ctx.workspaceId);
 return json({ok:true,role:data.role,permission_key:data.permission_key,allowed:data.allowed});
}
