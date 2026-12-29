import { json, body, id, audit } from "../_shared.js";
export async function onRequestGet({env}) {
 if(!env.DB) return json({error:"DB binding missing"},503);
 return json(await env.DB.prepare("SELECT o.*,c.name customer_name FROM orders o LEFT JOIN customers c ON c.id=o.customer_id ORDER BY o.created_at DESC LIMIT 200").all());
}
export async function onRequestPost({request,env}) {
 if(!env.DB) return json({error:"DB binding missing"},503);
 const b=await body(request); if(!b.title?.trim() || !Number.isFinite(Number(b.amount)) || Number(b.amount)<0) return json({error:"Valid title and non-negative amount required"},400);
 const oid=id();
 await env.DB.prepare("INSERT INTO orders(id,customer_id,title,amount,status) VALUES(?,?,?,?,?)")
 .bind(oid,b.customer_id||null,b.title.trim(),Number(b.amount),"pending").run();
 await audit(env,"order.created",oid,b.title);
 return json({id:oid,ok:true,payment_status:"unverified"},201);
}
