import { json, id } from "../_shared.js";
export async function onRequestGet({env}) {
 const checks=[];
 checks.push({component:"Pages API",ok:true,detail:"Function is responding"});
 if(env.DB) { try { await env.DB.prepare("SELECT 1").first(); checks.push({component:"D1",ok:true,detail:"Database query succeeded"}); }
 catch(e){checks.push({component:"D1",ok:false,detail:e.message});} }
 else checks.push({component:"D1",ok:false,detail:"DB binding is missing"});
 checks.push({component:"Workers AI",ok:!!env.AI,detail:env.AI?"Binding detected":"AI binding not configured"});
 for(const [n,k] of [["Gemini","GEMINI_API_KEY"],["DeepSeek","DEEPSEEK_API_KEY"],["OpenAI","OPENAI_API_KEY"]])
   checks.push({component:n,ok:!!env[k],detail:env[k]?"Secret configured (not tested)":"Secret not configured"});
 if(env.DB) for(const c of checks.filter(x=>!x.ok)) {
   try { await env.DB.prepare("INSERT INTO diagnostic_events(id,level,component,message) VALUES(?,?,?,?)")
    .bind(id(),"warning",c.component,c.detail).run(); } catch {}
 }
 return json({checks,generatedAt:new Date().toISOString(),repairs:"Diagnostics are read-only; no automatic repair was attempted."});
}
