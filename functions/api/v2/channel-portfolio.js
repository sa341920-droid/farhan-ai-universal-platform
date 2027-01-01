import {json,fail,requireUser} from "../../_v2/shared.js";
async function member(env,wid,uid){return env.DB.prepare("SELECT m.role,w.status FROM v2_workspace_members m JOIN v2_workspaces w ON w.id=m.workspace_id WHERE m.workspace_id=? AND m.user_id=? AND m.status='active'").bind(wid,uid).first()}
export async function onRequestGet({request,env}){
 const auth=await requireUser(request,env);if(auth.response)return auth.response;
 const wid=new URL(request.url).searchParams.get("workspaceId");if(!wid)return fail("workspaceId query parameter required");
 const access=await member(env,wid,auth.user.id);if(!access||access.status!=="active")return fail("Workspace access denied",403);
 const result=await env.DB.prepare("SELECT platform,connection_status,monetization_status,COUNT(*) AS total FROM v2_channels WHERE workspace_id=? GROUP BY platform,connection_status,monetization_status ORDER BY platform,connection_status").bind(wid).all();
 const summary={total:0,connected:0,notConnected:0,pending:0,errors:0,byPlatform:{},byMonetization:{}};
 for(const row of result.results||[]){const count=Number(row.total)||0;summary.total+=count;summary.byPlatform[row.platform]=(summary.byPlatform[row.platform]||0)+count;summary.byMonetization[row.monetization_status||"unknown"]=(summary.byMonetization[row.monetization_status||"unknown"]||0)+count;if(row.connection_status==="connected")summary.connected+=count;else if(row.connection_status==="pending")summary.pending+=count;else if(row.connection_status==="error"||row.connection_status==="expired")summary.errors+=count;else summary.notConnected+=count}
 return json({ok:true,workspaceId:wid,summary,note:"Counts are based on saved channel records; provider analytics and earnings are not inferred."});
}
