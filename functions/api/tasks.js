import { json, body, id, audit } from "../_shared.js";
export async function onRequestGet({env}) {
 if(!env.DB) return json({error:"DB binding missing"},503);
 return json(await env.DB.prepare("SELECT * FROM tasks ORDER BY created_at DESC LIMIT 200").all());
}
export async function onRequestPost({request,env}) {
 if(!env.DB) return json({error:"DB binding missing"},503);
 const b=await body(request); if(!b.title?.trim()) return json({error:"Task title is required"},400);
 const taskId=id();
 await env.DB.prepare("INSERT INTO tasks(id,title,description,priority,due_at) VALUES(?,?,?,?,?)")
  .bind(taskId,b.title.trim(),b.description||"",["low","normal","high"].includes(b.priority)?b.priority:"normal",b.due_at||null).run();
 await audit(env,"task.created",taskId,b.title);
 return json({id:taskId,ok:true},201);
}
export async function onRequestPatch({request,env}) {
 if(!env.DB) return json({error:"DB binding missing"},503);
 const b=await body(request); if(!b.id) return json({error:"Task id required"},400);
 if(!["open","in_progress","done","blocked"].includes(b.status)) return json({error:"Invalid status"},400);
 await env.DB.prepare("UPDATE tasks SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(b.status,b.id).run();
 await audit(env,"task.status_changed",b.id,b.status);
 return json({ok:true});
}
