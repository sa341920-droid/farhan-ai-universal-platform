import {json,fail,body,id,text,hash,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";

const makeToken=()=>{const bytes=crypto.getRandomValues(new Uint8Array(32));return [...bytes].map(x=>x.toString(16).padStart(2,"0")).join("")};
export async function onRequestGet({request,env}){
 const auth=await requireUser(request,env);if(auth.response)return auth.response;
 const access=await requireWorkspace(request,env,auth.user);if(access.response)return access.response;
 if(!["owner","admin"].includes(access.workspaceRole))return fail("Workspace owner/admin permission required",403);
 const r=await env.DB.prepare("SELECT id,email,role,expires_at,created_at FROM v2_workspace_invitations WHERE workspace_id=? AND accepted_at IS NULL AND expires_at>? ORDER BY created_at DESC").bind(access.workspaceId,new Date().toISOString()).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const auth=await requireUser(request,env);if(auth.response)return auth.response;
 const access=await requireWorkspace(request,env,auth.user);if(access.response)return access.response;
 if(!["owner","admin"].includes(access.workspaceRole))return fail("Workspace owner/admin permission required",403);
 const b=await body(request),email=text(b?.email,254).toLowerCase(),role=text(b?.role,20);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return fail("Valid invite email required");
 if(!["admin","manager","editor","viewer"].includes(role))return fail("Invalid workspace role");
 if(role==="admin"&&access.workspaceRole!=="owner")return fail("Only workspace owner can invite an admin",403);
 const target=await env.DB.prepare("SELECT id FROM v2_users WHERE lower(email)=? AND status='active'").bind(email).first();
 if(target){const member=await env.DB.prepare("SELECT status FROM v2_workspace_members WHERE workspace_id=? AND user_id=?").bind(access.workspaceId,target.id).first();if(member?.status==="active")return fail("This user is already a workspace member",409)}
 const token=makeToken(),tokenHash=await hash(token),inviteId=id(),expires=new Date(Date.now()+7*86400000).toISOString();
 await env.DB.prepare("INSERT INTO v2_workspace_invitations(id,workspace_id,email,role,token_hash,invited_by,expires_at) VALUES(?,?,?,?,?,?,?)").bind(inviteId,access.workspaceId,email,role,tokenHash,auth.user.id,expires).run();
 await audit(env,auth.user.id,"workspace.invite.create","workspace_invitation",inviteId);
 return json({ok:true,id:inviteId,email,role,expires_at:expires,invite_token:token,delivery:"manual_share_required"},201);
}

export async function onRequestDelete({request,env}){
 const auth=await requireUser(request,env);if(auth.response)return auth.response;
 const access=await requireWorkspace(request,env,auth.user);if(access.response)return access.response;
 if(!["owner","admin"].includes(access.workspaceRole))return fail("Workspace owner/admin permission required",403);
 const b=await body(request),inviteId=text(b?.id,80);if(!inviteId)return fail("Invitation ID required");
 const result=await env.DB.prepare("DELETE FROM v2_workspace_invitations WHERE id=? AND workspace_id=? AND accepted_at IS NULL").bind(inviteId,access.workspaceId).run();
 if(!result.meta?.changes)return fail("Pending invitation not found",404);
 await audit(env,auth.user.id,"workspace.invite.revoke","workspace_invitation",inviteId);
 return json({ok:true,revoked:true});
}
