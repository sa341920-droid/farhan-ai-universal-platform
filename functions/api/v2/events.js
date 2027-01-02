import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["draft","published","cancelled"]);
function iso(v){if(!v)return null;const d=new Date(v);return Number.isNaN(d.getTime())?false:d.toISOString()}
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT e.id,e.title,e.description,e.start_at,e.end_at,e.location,e.capacity,e.status,e.created_at,e.updated_at,COUNT(CASE WHEN r.status='registered' THEN 1 END) registered_count FROM v2_events e LEFT JOIN v2_event_registrations r ON r.event_id=e.id AND r.workspace_id=e.workspace_id WHERE e.workspace_id=? GROUP BY e.id ORDER BY e.start_at DESC LIMIT 500").bind(w.workspaceId).all();
 return json({ok:true,workspace:w.workspace,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),title=text(b?.title,180),start=iso(b?.startAt),end=iso(b?.endAt),capacity=b?.capacity==null||b.capacity===""?null:Number(b.capacity);
 if(!title||!start||!end)return fail("Event title, start and end are required");
 if(start===false||end===false||end<=start)return fail("Valid event dates are required; end must be after start");
 if(capacity!==null&&(!Number.isInteger(capacity)||capacity<1))return fail("Capacity must be a positive integer");
 const eid=id();
 await env.DB.prepare("INSERT INTO v2_events(id,workspace_id,title,description,start_at,end_at,location,capacity,created_by) VALUES(?,?,?,?,?,?,?,?,?)").bind(eid,w.workspaceId,title,text(b?.description,4000),start,end,text(b?.location,300),capacity,a.user.id).run();
 await audit(env,a.user.id,"event.create","event",eid);
 return json({ok:true,id:eid,status:"draft"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),eid=text(b?.id,64),status=text(b?.status,20);
 if(!eid||!statuses.has(status))return fail("Event id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_events SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,eid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Event not found",404);
 await audit(env,a.user.id,"event.update","event",eid);
 return json({ok:true,id:eid,status});
}
