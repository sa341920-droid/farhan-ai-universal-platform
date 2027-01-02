import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["prospect","active","inactive"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT p.id,p.brand_name,p.contact_name,p.email,p.phone,p.website,p.industry,p.status,p.notes,p.created_at,p.updated_at,COUNT(c.id) collaboration_count FROM v2_brand_partners p LEFT JOIN v2_brand_collaborations c ON c.partner_id=p.id AND c.workspace_id=p.workspace_id WHERE p.workspace_id=? GROUP BY p.id ORDER BY p.brand_name LIMIT 500").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),name=text(b?.brandName,180),contact=text(b?.contactName,160),email=text(b?.email,254).toLowerCase(),phone=text(b?.phone,40),website=text(b?.website,500),industry=text(b?.industry,100),notes=text(b?.notes,2000);
 if(!name)return fail("Brand name is required");
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return fail("Invalid contact email");
 if(website&&!/^https:\/\//i.test(website))return fail("Website must use HTTPS");
 const pid=id();
 await env.DB.prepare("INSERT INTO v2_brand_partners(id,workspace_id,brand_name,contact_name,email,phone,website,industry,notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(pid,w.workspaceId,name,contact,email,phone,website,industry,notes,a.user.id).run();
 await audit(env,a.user.id,"brand_partner.create","brand_partner",pid);
 return json({ok:true,id:pid,status:"prospect"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),pid=text(b?.id,64),status=text(b?.status,20);
 if(!pid||!statuses.has(status))return fail("Brand partner id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_brand_partners SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,pid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Brand partner not found",404);
 await audit(env,a.user.id,"brand_partner.update","brand_partner",pid);
 return json({ok:true,id:pid,status});
}
