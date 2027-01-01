import { json, body, id } from "../_shared.js";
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
 return answer;
}
export async function onRequestPost({request,env}) {
 const b=await body(request); const userPrompt=String(b.message||"").trim();
 if(!userPrompt) return json({error:"Message is required"},400);
 const prompt = `You are FARHAN AI Agent. Follow these response rules on every request:
- If the user asks for Roman Urdu, reply entirely in natural Pakistani Roman Urdu. Do not use Hindi vocabulary, Devanagari, or Hindi-style transliterations. Keep technical product names in English where necessary.
- Be accurate, practical and honest. Never invent the user's sales, costs, stock, customer counts, profit, business performance or available funds.
- When real business data is missing, clearly label every figure as an illustrative assumption or ask for the missing data. Do not present assumed targets as forecasts or promises.
- For budgets and targets, show each line item, calculate subtotals and grand totals, and independently re-check arithmetic. Ensure totals match the listed items. If a figure cannot be verified, say so.
- Make recommendations proportionate to a small local business; do not recommend expansion, renovation or large spending without evidence and an explicit budget.
- For long answers, use clear sections and concise complete points. Never intentionally stop mid-sentence or leave a section unfinished. If the response limit is reached, end with: "Jawab yahan tak pohancha hai — Continue par click karein."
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
   let answer;
   if(p==="cloudflare") {
    const r=await env.AI.run("@cf/meta/llama-3.1-8b-instruct-fast",{messages:[{role:"user",content:prompt}],max_tokens:2048});
    answer=r.response||r.result?.response||JSON.stringify(r);
   } else answer=await callExternal(p,env[p.toUpperCase()+"_API_KEY"],prompt);
   return json({ok:true,provider:p,answer,failoverTried:errors});
  } catch(e){errors.push({provider:p,error:e.message});}
 }
 return json({ok:false,error:"No configured AI provider succeeded. Configure Workers AI binding or provider secrets.",providersTried:errors},503);
}
