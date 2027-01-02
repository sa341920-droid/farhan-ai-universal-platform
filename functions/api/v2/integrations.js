import {json,requireUser,requireWorkspace} from "../../_v2/shared.js";
const groups={
 ai:[["cloudflare-workers-ai","Cloudflare Workers AI","AI"],["openai","OpenAI","OPENAI_API_KEY"],["google-gemini","Google Gemini","GEMINI_API_KEY"],["deepseek","DeepSeek","DEEPSEEK_API_KEY"],["anthropic","Anthropic","ANTHROPIC_API_KEY"],["groq","Groq","GROQ_API_KEY"],["mistral","Mistral","MISTRAL_API_KEY"]],
 communications:[["whatsapp-business","WhatsApp Business","WA_ACCESS_TOKEN"],["telegram","Telegram Bot","TELEGRAM_BOT_TOKEN"]],
 social:[["facebook","Facebook Pages","FACEBOOK_ACCESS_TOKEN"],["instagram","Instagram Professional","INSTAGRAM_ACCESS_TOKEN"],["youtube","YouTube","GOOGLE_CLIENT_ID"],["tiktok","TikTok","TIKTOK_ACCESS_TOKEN"],["linkedin","LinkedIn","LINKEDIN_ACCESS_TOKEN"],["pinterest","Pinterest","PINTEREST_ACCESS_TOKEN"],["snapchat","Snapchat","SNAPCHAT_ACCESS_TOKEN"]]
};
export async function onRequestGet({request,env}){
 const auth=await requireUser(request,env);if(auth.response)return auth.response;
 const access=await requireWorkspace(request,env,auth.user);if(access.response)return access.response;
 const result={};
 for(const [group,items] of Object.entries(groups)){
  result[group]=items.map(([id,name,key])=>{const present=key==="AI"?!!env.AI:!!env[key];return{id,name,credentialsPresent:present,status:present?"credentials_present_unverified":"not_configured",live:false,verification:"not_tested"}})
 }
 const all=Object.values(result).flat();
 return json({ok:true,workspace_id:access.workspaceId,workspace_role:access.workspaceRole,groups:result,secretValuesExposed:false,liveConnections:0,summary:{total:all.length,configured:all.filter(x=>x.credentialsPresent).length,missing:all.filter(x=>!x.credentialsPresent).length,liveVerified:0},warning:"Environment credentials are deployment-wide and their presence does not prove workspace authorization or a successful live connection. No provider calls are made by this read-only check."});
}
