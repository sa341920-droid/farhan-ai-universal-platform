import {json,fail,body,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../../_v2/shared.js";
export async function onRequestPatch({request,env}) {
 const a=await requireUser(request,env); if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user); if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w); if(denied)return denied;
 const b=await body(request);
 if(!b?.id||!["draft","confirmed","completed","cancelled"].includes(b.status))return fail("Valid order id and status required");
 const r=await env.DB.prepare("UPDATE v2_orders SET status=? WHERE id=? AND workspace_id=?").bind(b.status,b.id,w.workspaceId).run();
 if(r.meta?.changes)await audit(env,a.user.id,"order.status."+b.status,"order",b.id);
 return json({ok:true,changes:r.meta?.changes||0});
}
