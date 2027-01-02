import {json,requireUser,requireWorkspace} from "../../_v2/shared.js";
const stages=["lead","contacted","qualified","proposal","negotiation","won"];
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT lead_id,from_stage,to_stage,changed_at FROM v2_conversion_funnel_events WHERE workspace_id=? ORDER BY changed_at DESC LIMIT 10000").bind(w.workspaceId).all();
 const events=r.results||[],reached=new Map(stages.map(s=>[s,new Set()])),lost=new Set(),transitions=new Map();
 for(const e of events){if(reached.has(e.to_stage))reached.get(e.to_stage).add(e.lead_id);if(e.to_stage==="lost")lost.add(e.lead_id);if(e.from_stage){const key=e.from_stage+" -> "+e.to_stage;transitions.set(key,(transitions.get(key)||0)+1)}}
 const total=reached.get("lead").size;
 const funnel=stages.map((stage,i)=>{const count=reached.get(stage).size;return{stage,leadsReached:count,fromLeadRate:total?Number((count/total*100).toFixed(2)):null,stepRate:i&&reached.get(stages[i-1]).size?Number((count/reached.get(stages[i-1]).size*100).toFixed(2)):null}});
 return json({ok:true,workspaceId:w.workspaceId,summary:{leadsTracked:total,won:reached.get("won").size,lost:lost.size,eventsRecorded:events.length,winRate:total?Number((reached.get("won").size/total*100).toFixed(2)):null},funnel,transitions:[...transitions].map(([transition,count])=>({transition,count})),note:"Stage reach counts use baseline records captured at migration and stage changes recorded after migration. Earlier historical stage transitions are unavailable; these are not time-to-convert metrics."});
}
