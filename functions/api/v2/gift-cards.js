import {json,fail,body,id,text,hash,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
function makeCode(){const bytes=crypto.getRandomValues(new Uint8Array(16));return "ROYAL-"+[...bytes].map(x=>x.toString(16).padStart(2,"0")).join("").toUpperCase()}
function expiry(value){if(value==null||value==="")return null;const d=new Date(value);return Number.isNaN(d.getTime())?false:d.toISOString()}
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT g.id,g.customer_id,c.name customer_name,g.code_hint,g.initial_balance,g.balance,g.status,g.expires_at,g.created_at FROM v2_gift_cards g LEFT JOIN v2_customers c ON c.id=g.customer_id AND c.workspace_id=g.workspace_id WHERE g.workspace_id=? ORDER BY g.created_at DESC LIMIT 500").bind(w.workspaceId).all();
 return json({ok:true,workspace:w.workspace,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),amount=Number(b?.amount),customerId=text(b?.customerId,64)||null,expires=expiry(b?.expiresAt);
 if(!Number.isFinite(amount)||amount<=0)return fail("Gift card amount must be greater than zero");
 if(expires===false)return fail("Invalid expiry date");
 if(customerId){const c=await env.DB.prepare("SELECT id FROM v2_customers WHERE id=? AND workspace_id=?").bind(customerId,w.workspaceId).first();if(!c)return fail("Customer not found",404)}
 const code=makeCode(),gid=id();
 await env.DB.prepare("INSERT INTO v2_gift_cards(id,workspace_id,customer_id,code_hash,code_hint,initial_balance,balance,expires_at,created_by) VALUES(?,?,?,?,?,?,?,?,?)").bind(gid,w.workspaceId,customerId,await hash(code),code.slice(-4),amount,amount,expires,a.user.id).run();
 await audit(env,a.user.id,"gift_card.issue","gift_card",gid);
 return json({ok:true,id:gid,code,codeHint:code.slice(-4),balance:amount,expiresAt:expires},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),gid=text(b?.id,64);
 if(!gid)return fail("Gift card id required");
 const r=await env.DB.prepare("UPDATE v2_gift_cards SET status='disabled',updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=? AND status='active'").bind(gid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Active gift card not found",404);
 await audit(env,a.user.id,"gift_card.disable","gift_card",gid);
 return json({ok:true,id:gid,status:"disabled"});
}
