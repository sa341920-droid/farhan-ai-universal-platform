import {json,fail,body,id,text,requireUser,requireWorkspace,audit} from "../../_v2/shared.js";
const managers=new Set(["owner","admin","manager"]);
const states=new Set(["prospect","active","paused","closed"]);
const emailOk=value=>!value||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
function clean(v,max){return text(v,max)}
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const url=new URL(request.url),status=url.searchParams.get("status");
 if(status&&!states.has(status))return fail("Invalid client status");
 const q=clean(url.searchParams.get("q"),100);
 let sql="SELECT id,client_code,name,business_name,email,phone,country_code,status,notes,created_at,updated_at FROM v2_clients WHERE workspace_id=?";
 const args=[w.workspaceId];
 if(status){sql+=" AND status=?";args.push(status)}
 if(q){sql+=" AND (name LIKE ? OR business_name LIKE ? OR email LIKE ? OR phone LIKE ?)";args.push("%"+q+"%","%"+q+"%","%"+q+"%","%"+q+"%")}
 sql+=" ORDER BY created_at DESC LIMIT 500";
 const result=await env.DB.prepare(sql).bind(...args).all();
 return json({ok:true,workspaceId:w.workspaceId,items:result.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.workspaceRole))return fail("Workspace manager permission required",403);
 const b=await body(request),name=clean(b?.name,160),email=clean(b?.email,254).toLowerCase(),status=clean(b?.status||"prospect",20);
 if(!name)return fail("Client name is required");
 if(!emailOk(email))return fail("Valid client email required");
 if(!states.has(status))return fail("Invalid client status");
 const clientId=id(),code=clean(b?.client_code,64)||null;
 try{
  await env.DB.prepare("INSERT INTO v2_clients(id,workspace_id,client_code,name,business_name,email,phone,country_code,status,notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
   .bind(clientId,w.workspaceId,code,name,clean(b?.business_name,160)||null,email||null,clean(b?.phone,40)||null,clean(b?.country_code,3)||null,status,clean(b?.notes,3000)||null,a.user.id).run();
 }catch{return fail("Client could not be saved; client code or email may already exist in this workspace",409)}
 await audit(env,a.user.id,"client.create","client",clientId);
 return json({ok:true,id:clientId,status},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.workspaceRole))return fail("Workspace manager permission required",403);
 const b=await body(request),clientId=clean(b?.id,64);
 if(!clientId)return fail("Client id required");
 const current=await env.DB.prepare("SELECT id FROM v2_clients WHERE id=? AND workspace_id=?").bind(clientId,w.workspaceId).first();
 if(!current)return fail("Client not found",404);
 const fields={client_code:64,name:160,business_name:160,email:254,phone:40,country_code:3,status:20,notes:3000};
 const sets=[],values=[];
 for(const [key,max] of Object.entries(fields)){
  if(!Object.hasOwn(b,key))continue;
  let value=clean(b[key],max);
  if(key==="email"){value=value.toLowerCase();if(!emailOk(value))return fail("Valid client email required");value=value||null}
  if(key==="status"&&!states.has(value))return fail("Invalid client status");
  if(["client_code","business_name","phone","country_code","notes"].includes(key))value=value||null;
  if(key==="name"&&!value)return fail("Client name cannot be empty");
  sets.push(key+"=?");values.push(value);
 }
 if(!sets.length)return fail("No editable client fields supplied");
 sets.push("updated_at=CURRENT_TIMESTAMP");values.push(clientId,w.workspaceId);
 try{await env.DB.prepare("UPDATE v2_clients SET "+sets.join(",")+" WHERE id=? AND workspace_id=?").bind(...values).run()}
 catch{return fail("Client update conflicts with an existing client code/email or invalid data",409)}
 await audit(env,a.user.id,"client.update","client",clientId);
 return json({ok:true,id:clientId});
}
