import {json,fail,body,text,hash,requireUser,audit} from "../../../_v2/shared.js";
export async function onRequestPost({request,env}){
 const auth=await requireUser(request,env);if(auth.response)return auth.response;
 const b=await body(request),token=text(b?.token,128);if(!/^[a-f0-9]{64}$/.test(token))return fail("Valid invitation token required");
 const tokenHash=await hash(token),now=new Date().toISOString();
 const invite=await env.DB.prepare("SELECT id,workspace_id,email,role,expires_at FROM v2_workspace_invitations WHERE token_hash=? AND accepted_at IS NULL AND expires_at>?").bind(tokenHash,now).first();
 if(!invite)return fail("Invitation is invalid, expired, or already used",410);
 if(String(auth.user.email).toLowerCase()!==String(invite.email).toLowerCase())return fail("Sign in using the email address the invitation was issued to",403);
 const acceptanceMarker=now+"|"+crypto.randomUUID();
 await env.DB.batch([
  env.DB.prepare("UPDATE v2_workspace_invitations SET accepted_at=? WHERE id=? AND accepted_at IS NULL AND expires_at>?").bind(acceptanceMarker,invite.id,now),
  env.DB.prepare("INSERT INTO v2_workspace_members(workspace_id,user_id,role,status) SELECT workspace_id,?,role,'active' FROM v2_workspace_invitations WHERE id=? AND accepted_at=? ON CONFLICT(workspace_id,user_id) DO UPDATE SET role=excluded.role,status='active'").bind(auth.user.id,invite.id,acceptanceMarker)
 ]);
 await audit(env,auth.user.id,"workspace.invite.accept","workspace",invite.workspace_id);
 return json({ok:true,workspace_id:invite.workspace_id,role:invite.role});
}
