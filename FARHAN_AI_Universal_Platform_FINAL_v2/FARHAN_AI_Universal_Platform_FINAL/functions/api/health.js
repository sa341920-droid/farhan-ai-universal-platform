import { json } from "../_shared.js";
export async function onRequestGet({env}) {
  let db = false, dbError = null;
  try { if (!env.DB) throw new Error("DB binding missing"); await env.DB.prepare("SELECT 1").first(); db = true; }
  catch(e) { dbError = e.message; }
  return json({
    app:"FARHAN AI Universal Platform", status: db ? "ok" : "needs_setup",
    checks:{api:true,d1:db,workersAI:!!env.AI,gemini:!!env.GEMINI_API_KEY,deepseek:!!env.DEEPSEEK_API_KEY,openai:!!env.OPENAI_API_KEY},
    dbError, timestamp:new Date().toISOString()
  }, db ? 200 : 503);
}
