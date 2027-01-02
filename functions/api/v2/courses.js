import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["draft","published","archived"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT c.id,c.title,c.description,c.status,c.price,c.currency,c.created_at,c.updated_at,COUNT(l.id) lesson_count FROM v2_courses c LEFT JOIN v2_course_lessons l ON l.course_id=c.id AND l.workspace_id=c.workspace_id WHERE c.workspace_id=? GROUP BY c.id ORDER BY c.created_at DESC LIMIT 300").bind(w.workspaceId).all();
 return json({ok:true,workspace:w.workspace,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),title=text(b?.title,180),description=text(b?.description,4000),price=Number(b?.price??0),currency=text(b?.currency||"PKR",3).toUpperCase();
 if(!title||!Number.isFinite(price)||price<0||currency.length!==3)return fail("Course title, non-negative price and 3-letter currency are required");
 const cid=id();
 await env.DB.prepare("INSERT INTO v2_courses(id,workspace_id,title,description,price,currency,created_by) VALUES(?,?,?,?,?,?,?)").bind(cid,w.workspaceId,title,description,price,currency,a.user.id).run();
 await audit(env,a.user.id,"course.create","course",cid);
 return json({ok:true,id:cid,status:"draft"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),cid=text(b?.id,64),hasStatus=Object.hasOwn(b||{},"status"),hasTitle=Object.hasOwn(b||{},"title"),hasDescription=Object.hasOwn(b||{},"description"),hasPrice=Object.hasOwn(b||{},"price");
 if(!cid||(!hasStatus&&!hasTitle&&!hasDescription&&!hasPrice))return fail("Course id and at least one change are required");
 if(hasStatus&&!statuses.has(text(b.status,20)))return fail("Invalid course status");
 const title=hasTitle?text(b.title,180):null,description=hasDescription?text(b.description,4000):null,price=hasPrice?Number(b.price):null;
 if(hasTitle&&!title)return fail("Course title cannot be empty");
 if(hasPrice&&(!Number.isFinite(price)||price<0))return fail("Course price must be zero or more");
 const r=await env.DB.prepare("UPDATE v2_courses SET status=CASE WHEN ?=1 THEN ? ELSE status END,title=CASE WHEN ?=1 THEN ? ELSE title END,description=CASE WHEN ?=1 THEN ? ELSE description END,price=CASE WHEN ?=1 THEN ? ELSE price END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(hasStatus?1:0,hasStatus?text(b.status,20):"draft",hasTitle?1:0,title,hasDescription?1:0,description,hasPrice?1:0,price,cid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Course not found",404);
 await audit(env,a.user.id,"course.update","course",cid);
 return json({ok:true,id:cid,updated:true});
}
