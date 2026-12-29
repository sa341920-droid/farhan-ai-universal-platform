import { json, body, id, audit } from "../_shared.js";
export async function onRequestGet({env}) {
 if(!env.DB) return json({error:"DB binding missing"},503);
 return json(await env.DB.prepare("SELECT id,category,content,approved,created_at FROM memory_items ORDER BY created_at DESC LIMIT 300").all());
}
export async function onRequestPost({request,env}) {
 if(!env.DB) return json({error:"DB binding missing"},503);
 const b=await body(request); if(!b.content?.trim()) return json({error:"Memory content required"},400);
 const mid=id();
 await env.DB.prepare("INSERT INTO memory_items(id,category,content,approved) VALUES(?,?,?,?)")
 .bind(mid,b.category||"general",b.content.trim(),b.approved===true?1:0).run();
 await audit(env,"memory.created",mid,b.category||"general");
 return json({id:mid,ok:true},201);
}
