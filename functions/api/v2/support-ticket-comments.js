import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const managers=new Set(["owner","admin","manager"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const ticketId=text(new URL(request.url).searchParams.get("ticket_id"),64);if(!ticketId)return fail("Ticket id required");
 const ticket=await env.DB.prepare("SELECT id FROM v2_support_tickets WHERE id=? AND workspace_id=?").bind(ticketId,w.workspaceId).first();
 if(!ticket)return fail("Ticket not found",404);
 const canSeeInternal=managers.has(w.workspaceRole)?1:0;
 const r=await env.DB.prepare("SELECT c.id,c.ticket_id,c.author_id,u.display_name AS author_name,c.body,c.visibility,c.created_at FROM v2_support_ticket_comments c JOIN v2_users u ON u.id=c.author_id WHERE c.workspace_id=? AND c.ticket_id=? AND (c.visibility='public' OR ?=1) ORDER BY c.created_at ASC LIMIT 1000").bind(w.workspaceId,ticketId,canSeeInternal).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),ticketId=text(b?.ticketId,64),comment=text(b?.body,4000),visibility=text(b?.visibility||"public",12);
 if(!ticketId||!comment)return fail("Ticket id and comment are required");
 if(!["public","internal"].includes(visibility))return fail("Invalid comment visibility");
 if(visibility==="internal"&&!managers.has(w.workspaceRole))return fail("Manager permission required for internal notes",403);
 const ticket=await env.DB.prepare("SELECT id FROM v2_support_tickets WHERE id=? AND workspace_id=?").bind(ticketId,w.workspaceId).first();
 if(!ticket)return fail("Ticket not found",404);
 const cid=id();
 await env.DB.prepare("INSERT INTO v2_support_ticket_comments(id,workspace_id,ticket_id,author_id,body,visibility) VALUES(?,?,?,?,?,?)").bind(cid,w.workspaceId,ticketId,a.user.id,comment,visibility).run();
 await env.DB.prepare("UPDATE v2_support_tickets SET updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(ticketId,w.workspaceId).run();
 await audit(env,a.user.id,"support_ticket.comment","support_ticket_comment",cid);
 return json({ok:true,id:cid,visibility},201);
}
