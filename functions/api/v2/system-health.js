import {json,requireUser,requireWorkspace} from "../../_v2/shared.js";
const checks=[
 ["customers","v2_customers"],
 ["products","v2_products"],
 ["orders","v2_orders"],
 ["appointments","v2_appointments"],
 ["customer_followups","v2_customer_followups"]
];
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const results=[];
 for(const [key,table] of checks){
  try{
   const r=await env.DB.prepare("SELECT COUNT(*) AS total FROM "+table+" WHERE workspace_id=?").bind(w.workspaceId).first();
   results.push({key,status:"ok",total:Number(r?.total||0)});
  }catch{
   results.push({key,status:"unavailable",total:null});
  }
 }
 const ok=results.every(x=>x.status==="ok");
 return json({ok:true,overall:ok?"healthy":"degraded",database:"connected",workspaceId:w.workspaceId,checkedAt:new Date().toISOString(),checks:results});
}
