import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT id,service_name,description,duration_minutes,price,currency,status,created_at,updated_at FROM v2_bookable_services WHERE workspace_id=? ORDER BY service_name LIMIT 500").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),name=text(b?.serviceName,180),duration=Number(b?.durationMinutes??60),price=Number(b?.price??0),currency=text(b?.currency||"PKR",3).toUpperCase();
 if(!name||!Number.isInteger(duration)||duration<5||duration>1440||!Number.isFinite(price)||price<0||currency.length!==3)return fail("Service name, valid duration and non-negative price are required");
 const sid=id();
 try{await env.DB.prepare("INSERT INTO v2_bookable_services(id,workspace_id,service_name,description,duration_minutes,price,currency,created_by) VALUES(?,?,?,?,?,?,?,?)").bind(sid,w.workspaceId,name,text(b?.description,2000),duration,price,currency,a.user.id).run()}
 catch{return fail("Service name already exists in this workspace",409)}
 await audit(env,a.user.id,"bookable_service.create","bookable_service",sid);
 return json({ok:true,id:sid,status:"active"},201);
}
