import {json,fail,body,id,text,requireUser,requireWorkspace,audit} from "../../_v2/shared.js";
const managers=new Set(["owner","admin","manager"]);
const emailOk=v=>!v||/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(v);
const currencyOk=v=>/^[A-Z]{3}$/.test(v);
const fields={supplier_code:64,name:160,business_name:160,contact_name:160,email:254,phone:40,address:500,city:100,country:100,tax_id:100,payment_terms:200,currency:3,status:20,notes:3000};
function cleanValue(key,value){let v=text(value,fields[key]);if(key==="email")v=v.toLowerCase();if(["supplier_code","business_name","contact_name","email","phone","address","city","tax_id","notes"].includes(key))v=v||null;if(key==="country")v=v||"Pakistan";if(key==="payment_terms")v=v||"";if(key==="currency")v=v.toUpperCase();return v}
function validate(key,value){if(key==="name"&&!text(value,160))return "Supplier name is required";if(key==="email"&&!emailOk(text(value,254)))return "Valid supplier email required";if(key==="currency"&&!currencyOk(text(value,3).toUpperCase()))return "Currency must be a 3-letter ISO code";if(key==="status"&&!["active","inactive"].includes(text(value,20)))return "Invalid supplier status";return ""}
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const u=new URL(request.url),q=text(u.searchParams.get("q"),100),status=text(u.searchParams.get("status"),20);
 if(status&&!["active","inactive"].includes(status))return fail("Invalid supplier status");
 let sql="SELECT id,supplier_code,name,business_name,contact_name,email,phone,address,city,country,tax_id,payment_terms,currency,status,notes,created_at,updated_at FROM v2_suppliers WHERE workspace_id=?";
 const args=[w.workspaceId];
 if(status){sql+=" AND status=?";args.push(status)}
 if(q){sql+=" AND (name LIKE ? OR business_name LIKE ? OR contact_name LIKE ? OR email LIKE ? OR phone LIKE ? OR tax_id LIKE ?)";for(let i=0;i<6;i++)args.push("%"+q+"%")}
 sql+=" ORDER BY status,name LIMIT 500";
 const r=await env.DB.prepare(sql).bind(...args).all();
 return json({ok:true,workspaceId:w.workspaceId,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.workspaceRole))return fail("Workspace manager permission required",403);
 const b=await body(request);if(!b||typeof b!=="object")return fail("Invalid supplier data");
 for(const k of ["name","email","currency","status"])if(Object.hasOwn(b,k)){const e=validate(k,b[k]);if(e)return fail(e)}
 const supplierId=id(),values={};for(const k of Object.keys(fields))values[k]=Object.hasOwn(b,k)?cleanValue(k,b[k]):null;
 values.name=cleanValue("name",b.name);values.country=cleanValue("country",b.country||"Pakistan");values.payment_terms=cleanValue("payment_terms",b.payment_terms);values.currency=cleanValue("currency",b.currency||"PKR");values.status=cleanValue("status",b.status||"active");
 try{
  await env.DB.prepare("INSERT INTO v2_suppliers(id,workspace_id,supplier_code,name,business_name,contact_name,email,phone,address,city,country,tax_id,payment_terms,currency,status,notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
   .bind(supplierId,w.workspaceId,values.supplier_code,values.name,values.business_name,values.contact_name,values.email,values.phone,values.address,values.city,values.country,values.tax_id,values.payment_terms,values.currency,values.status,values.notes,a.user.id).run();
 }catch{return fail("Supplier could not be saved; code, email or tax ID may already exist in this workspace",409)}
 await audit(env,a.user.id,"supplier.create","supplier",supplierId);
 return json({ok:true,id:supplierId,status:values.status},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.workspaceRole))return fail("Workspace manager permission required",403);
 const b=await body(request),supplierId=text(b?.id,64);if(!supplierId)return fail("Supplier id required");
 const current=await env.DB.prepare("SELECT id FROM v2_suppliers WHERE id=? AND workspace_id=?").bind(supplierId,w.workspaceId).first();
 if(!current)return fail("Supplier not found in this workspace",404);
 const sets=[],values=[];
 for(const k of Object.keys(fields)){
  if(!Object.hasOwn(b,k))continue;
  const error=validate(k,b[k]);if(error)return fail(error);
  sets.push(k+"=?");values.push(cleanValue(k,b[k]));
 }
 if(!sets.length)return fail("No editable supplier fields supplied");
 sets.push("updated_at=CURRENT_TIMESTAMP");values.push(supplierId,w.workspaceId);
 try{await env.DB.prepare("UPDATE v2_suppliers SET "+sets.join(",")+" WHERE id=? AND workspace_id=?").bind(...values).run()}
 catch{return fail("Supplier update conflicts with an existing code, email or tax ID",409)}
 await audit(env,a.user.id,"supplier.update","supplier",supplierId);
 return json({ok:true,id:supplierId});
}
