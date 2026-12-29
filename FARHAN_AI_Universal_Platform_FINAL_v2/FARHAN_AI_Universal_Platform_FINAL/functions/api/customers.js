import { json, body, id, audit } from "../_shared.js";
export async function onRequestGet({env}) {
 if(!env.DB) return json({error:"DB binding missing"},503);
 return json(await env.DB.prepare("SELECT * FROM customers ORDER BY created_at DESC LIMIT 200").all());
}
export async function onRequestPost({request,env}) {
 if(!env.DB) return json({error:"DB binding missing"},503);
 const b=await body(request); if(!b.name?.trim()) return json({error:"Customer name is required"},400);
 const cid=id();
 await env.DB.prepare("INSERT INTO customers(id,name,phone,email,notes) VALUES(?,?,?,?,?)")
  .bind(cid,b.name.trim(),b.phone||"",b.email||"",b.notes||"").run();
 await audit(env,"customer.created",cid,b.name);
 return json({id:cid,ok:true},201);
}
