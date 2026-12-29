import { json, body, id, audit } from "../_shared.js";
export async function onRequestGet({env}) {
 if(!env.DB) return json({error:"DB binding missing"},503);
 return json(await env.DB.prepare("SELECT * FROM ledger ORDER BY created_at DESC LIMIT 300").all());
}
export async function onRequestPost({request,env}) {
 if(!env.DB) return json({error:"DB binding missing"},503);
 const b=await body(request);
 if(!["income","expense"].includes(b.entry_type)||!Number.isFinite(Number(b.amount))||Number(b.amount)<0||!b.description?.trim()) return json({error:"Valid type, amount and description required"},400);
 const lid=id();
 await env.DB.prepare("INSERT INTO ledger(id,entry_type,amount,description,verified) VALUES(?,?,?,?,0)")
 .bind(lid,b.entry_type,Number(b.amount),b.description.trim()).run();
 await audit(env,"ledger.entry_created_unverified",lid,b.description);
 return json({id:lid,ok:true,verified:false},201);
}
