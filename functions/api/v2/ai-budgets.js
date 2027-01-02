import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT b.id,b.period,b.budget_amount,b.currency,b.enabled,b.hard_limit_enabled,b.updated_at,COALESCE((SELECT SUM(e.cost) FROM v2_ai_usage_events e WHERE e.workspace_id=b.workspace_id AND e.currency=b.currency AND e.status='succeeded' AND e.cost IS NOT NULL AND e.created_at>=CASE b.period WHEN 'daily' THEN datetime('now','start of day') ELSE datetime('now','start of month') END),0) spent FROM v2_ai_budgets b WHERE b.workspace_id=? ORDER BY b.period").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[],note:"Spend is based on recorded usage events with known costs. It may not include unreported provider usage."});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),period=text(b?.period,12),amount=Number(b?.budgetAmount),currency=text(b?.currency||"PKR",3).toUpperCase(),enabled=b?.enabled===false?0:1,hard=b?.hardLimitEnabled===false?0:1;
 if(!["daily","monthly"].includes(period)||!Number.isFinite(amount)||amount<=0||currency.length!==3)return fail("Valid daily/monthly period, positive budget and currency are required");
 const existing=await env.DB.prepare("SELECT id FROM v2_ai_budgets WHERE workspace_id=? AND period=?").bind(w.workspaceId,period).first();
 if(existing){await env.DB.prepare("UPDATE v2_ai_budgets SET budget_amount=?,currency=?,enabled=?,hard_limit_enabled=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(amount,currency,enabled,hard,a.user.id,existing.id,w.workspaceId).run()}
 else{await env.DB.prepare("INSERT INTO v2_ai_budgets(id,workspace_id,period,budget_amount,currency,enabled,hard_limit_enabled,updated_by) VALUES(?,?,?,?,?,?,?,?)").bind(id(),w.workspaceId,period,amount,currency,enabled,hard,a.user.id).run()}
 await audit(env,a.user.id,"ai_budget.update","ai_budget",period);
 return json({ok:true,period,budgetAmount:amount,currency,enabled:Boolean(enabled),hardLimitEnabled:Boolean(hard)});
}
