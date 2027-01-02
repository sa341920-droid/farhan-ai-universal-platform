import {json,fail,body,id,text,requireUser,requireWorkspace,audit} from "../../_v2/shared.js";
const managers=new Set(["owner","admin","manager"]);
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.role))return fail("Manager permission required",403);
 const b=await body(request),pid=text(b?.policy_id,64);if(!pid)return fail("Policy id required");
 const policy=await env.DB.prepare("SELECT * FROM v2_ai_model_routing_policies WHERE id=? AND workspace_id=? AND enabled=1").bind(pid,w.workspaceId).first();
 if(!policy)return fail("Enabled model selection policy not found",404);
 const budgetRows=await env.DB.prepare("SELECT period,budget_amount,currency,hard_limit_enabled FROM v2_ai_budgets WHERE workspace_id=? AND enabled=1").bind(w.workspaceId).all();
 const budgetStatus=[];let budgetBlocked=null;
 for(const budget of budgetRows.results||[]){
  const modifier=budget.period==="daily"?"start of day":"start of month";
  const usage=await env.DB.prepare("SELECT COALESCE(SUM(cost),0) spent FROM v2_ai_usage_events WHERE workspace_id=? AND currency=? AND status='succeeded' AND cost IS NOT NULL AND created_at>=datetime('now',?)").bind(w.workspaceId,budget.currency,modifier).first();
  const spent=Number(usage?.spent||0),limit=Number(budget.budget_amount),remaining=Math.max(0,limit-spent),blocked=Boolean(budget.hard_limit_enabled)&&spent>=limit;
  budgetStatus.push({period:budget.period,currency:budget.currency,budget:limit,spent,remaining,hardLimitEnabled:Boolean(budget.hard_limit_enabled),blocked,warning:spent>=limit*0.8});
  if(blocked&&!budgetBlocked)budgetBlocked=budget.period+" AI budget exceeded ("+spent+" "+budget.currency+" of "+limit+")";
 }
 const required=JSON.parse(policy.required_capabilities_json||"[]");
 const r=await env.DB.prepare("SELECT m.id,m.model_code,m.display_name,m.capabilities_json,m.context_window,m.input_cost_per_million,m.output_cost_per_million,m.pricing_currency,m.free_tier,m.fallback_priority,p.display_name AS provider_name,p.connection_status,p.auth_type,p.credential_secret_ref FROM v2_ai_provider_models m JOIN v2_ai_provider_catalog p ON p.id=m.provider_id AND p.workspace_id=m.workspace_id WHERE m.workspace_id=? AND m.enabled=1 AND p.connection_status<>'disabled' ORDER BY m.fallback_priority,m.display_name").bind(w.workspaceId).all();
 const candidates=(r.results||[]).filter(m=>{
  const caps=JSON.parse(m.capabilities_json||"[]");
  if(!required.every(x=>caps.includes(x)))return false;
  if(policy.free_tier_only&&m.free_tier!==1)return false;
  if(policy.max_input_cost_per_million!==null&&(m.input_cost_per_million===null||m.input_cost_per_million>policy.max_input_cost_per_million))return false;
  if(policy.max_output_cost_per_million!==null&&(m.output_cost_per_million===null||m.output_cost_per_million>policy.max_output_cost_per_million))return false;
  return m.connection_status==="secret_reference_set"||m.auth_type==="none";
 });
 const preferred=candidates.find(m=>m.id===policy.preferred_model_id);
 const selected=budgetBlocked?null:(preferred||(policy.fallback_enabled?candidates[0]:null));
 const fallback=Boolean(selected&&!preferred);
 const reason=budgetBlocked|| (selected?(fallback?"Preferred model unavailable; selected next eligible fallback by priority":"Preferred model eligible"):"No eligible model has all required capabilities and a configured credential reference");
 const logId=id();
 await env.DB.prepare("INSERT INTO v2_ai_model_selection_logs(id,workspace_id,policy_id,selected_model_id,required_capabilities_json,fallback_used,reason,selected_by) VALUES(?,?,?,?,?,?,?,?)").bind(logId,w.workspaceId,pid,selected?.id||null,JSON.stringify(required),fallback?1:0,reason,a.user.id).run();
 await audit(env,a.user.id,"ai_model.select","ai_model_routing_policy",pid);
 return json({ok:true,selected:selected?{id:selected.id,model_code:selected.model_code,display_name:selected.display_name,provider_name:selected.provider_name,context_window:selected.context_window,input_cost_per_million:selected.input_cost_per_million,output_cost_per_million:selected.output_cost_per_million,pricing_currency:selected.pricing_currency,free_tier:Boolean(selected.free_tier),fallback_priority:selected.fallback_priority,credential_readiness:selected.auth_type==="none"?"no-auth-configured-not-live-verified":"secret-reference-configured-not-live-verified"}:null,fallback_used:fallback,reason,budget_status:budgetStatus,selection_log_id:logId,note:"Selection only. No AI provider API was called and no model response was generated. Budget checks use recorded usage with known costs."});
}
