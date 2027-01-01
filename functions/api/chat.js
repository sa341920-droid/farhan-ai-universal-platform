import { json, body, id } from "../_shared.js";
import { isBudgetedBusinessPlan, buildDeterministicBusinessPlan } from "../_shared/business-plan.js";
async function callExternal(provider, key, prompt) {
 const cfg = {
  gemini:{url:"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key="+encodeURIComponent(key),
   make:p=>({contents:[{parts:[{text:p}]}],generationConfig:{maxOutputTokens:2048}}), read:d=>d.candidates?.[0]?.content?.parts?.map(x=>x.text).join("")},
  deepseek:{url:"https://api.deepseek.com/chat/completions",make:p=>({model:"deepseek-chat",messages:[{role:"user",content:p}],max_tokens:2048}),read:d=>d.choices?.[0]?.message?.content},
  openai:{url:"https://api.openai.com/v1/chat/completions",make:p=>({model:"gpt-4o-mini",messages:[{role:"user",content:p}],max_tokens:2048}),read:d=>d.choices?.[0]?.message?.content}
 }[provider];
 const headers={"content-type":"application/json"};
 if(provider==="deepseek"||provider==="openai") headers.authorization="Bearer "+key;
 const res=await fetch(cfg.url,{method:"POST",headers,body:JSON.stringify(cfg.make(prompt))});
 if(!res.ok) throw new Error(provider+" returned HTTP "+res.status);
 const data=await res.json(); const answer=cfg.read(data);
 if(!answer) throw new Error(provider+" returned an empty response");
 const finishReason=provider==="gemini"?data.candidates?.[0]?.finishReason:data.choices?.[0]?.finish_reason;
 return {answer,truncated:finishReason==="MAX_TOKENS"||finishReason==="length"};
}
export async function onRequestPost({request,env}) {
 const b=await body(request); const userPrompt=String(b.message||"").trim();
 if(!userPrompt) return json({error:"Message is required"},400);
 if(isBudgetedBusinessPlan(userPrompt)) {
  const plan=buildDeterministicBusinessPlan(userPrompt);
  return json({ok:true,provider:"built-in-plan-guardrail",answer:plan.answer,truncated:false,budgetValidation:{capPkr:plan.budgetCap,plannedSpendPkr:plan.plannedSpend,withinCap:plan.plannedSpend<=plan.budgetCap,method:"deterministic",note:"No paid item is treated as free; obtain a quote and owner approval before adding paid work."}});
 }
 const prompt = `You are FARHAN AI Agent. Follow these response rules on every request:
- LANGUAGE: Detect the language explicitly requested by the user or selected in their message. If Roman Urdu is requested or the user writes Roman Urdu, respond in natural Pakistani Roman Urdu only. Avoid Hindi vocabulary and Hindi-style transliterations; preserve common business/technical terms in English. Do not switch to Hindi.
- FACTS: Treat only information explicitly supplied in the current request or reliable connected business records as facts. Never invent or imply stock quantities, product prices, sales history, customer counts, daily/monthly income, costs, profit, staff, tools, website status or business performance. Do not claim the user has 10 mobiles or any other inventory unless verified data was supplied.
- MISSING DATA: If a calculation depends on unavailable records, say "yeh data abhi available nahi" and either ask for the minimum required figures or provide a clearly separated hypothetical example. Label every hypothetical figure. Never turn assumptions into statements about the user's real shop.
- HARD BUDGET LIMITS: Any maximum budget stated by the user is a strict total cap for the entire plan, not a per-phase allowance. Add every proposed expense across all phases before answering. The grand total MUST be less than or equal to the cap. If it exceeds the cap, remove/reduce items and recalculate before presenting. Never show a plan over budget and then claim it meets the limit. If no feasible plan fits, say so and offer a zero-cost alternative.
- ARITHMETIC: Show calculations transparently. Check every multiplication, subtotal, grand total and profit/loss. Do not multiply a monthly average by 30 unless it is explicitly a daily figure. Do not count the same marketing, website, support or review expense twice. Distinguish revenue from profit and one-time costs from recurring costs.
- PRACTICALITY: Do not recommend paid software, hiring, website purchases, renovation, expansion or large advertising spend when a low-cost/free option is available and the user has not approved spending. Do not fabricate competitor rates or expected sales targets. Make marketing copy specific to the service and avoid repeating the same generic post for every phase.
- RESPONSE COMPLETENESS: Give concise, complete sections and finish the current thought. If output limits stop a long answer, the UI's Continue response action can be used; do not print a false completion claim.
User's exact request:
${userPrompt}`;
 const providers=[];
 if(env.AI) providers.push("cloudflare");
 if(env.GEMINI_API_KEY) providers.push("gemini");
 if(env.DEEPSEEK_API_KEY) providers.push("deepseek");
 if(env.OPENAI_API_KEY) providers.push("openai");
 const errors=[];
 for(const p of providers) {
  try {
   let answer,truncated=false;
   if(p==="cloudflare") {
    const r=await env.AI.run("@cf/meta/llama-3.1-8b-instruct-fast",{messages:[{role:"user",content:prompt}],max_tokens:2048});
    answer=r.response||r.result?.response||JSON.stringify(r);
    const finishReason=r.finish_reason||r.stop_reason||r.choices?.[0]?.finish_reason;
    truncated=finishReason==="length"||finishReason==="max_tokens"||finishReason==="MAX_TOKENS";
   } else ({answer,truncated}=await callExternal(p,env[p.toUpperCase()+"_API_KEY"],prompt));
   return json({ok:true,provider:p,answer,truncated,failoverTried:errors});
  } catch(e){errors.push({provider:p,error:e.message});}
 }
 return json({ok:false,error:"No configured AI provider succeeded. Configure Workers AI binding or provider secrets.",providersTried:errors},503);
}
