import {json,requireUser,requireWorkspace} from "../../_v2/shared.js";

export async function onRequestGet({request,env}){
 const auth=await requireUser(request,env);if(auth.response)return auth.response;
 const access=await requireWorkspace(request,env,auth.user);if(access.response)return access.response;
 const result=await env.DB.prepare("SELECT m.platform,m.account_id,a.account_name,m.channel_id,c.name AS channel_name,m.snapshot_date,m.followers,m.impressions,m.reach,m.engagements,m.video_views,m.source FROM v2_social_metrics_snapshots m LEFT JOIN v2_platform_accounts a ON a.id=m.account_id AND a.workspace_id=m.workspace_id LEFT JOIN v2_channels c ON c.id=m.channel_id AND c.workspace_id=m.workspace_id WHERE m.workspace_id=? ORDER BY m.snapshot_date DESC,m.created_at DESC LIMIT 2000").bind(access.workspaceId).all();
 const groups=new Map();
 for(const row of result.results||[]){
  const identity=row.channel_id||row.account_id;
  if(!identity)continue;
  const key=row.platform+":"+identity;
  if(!groups.has(key))groups.set(key,{platform:row.platform,accountId:row.account_id||null,channelId:row.channel_id||null,name:row.channel_name||row.account_name||"Account",snapshots:[]});
  groups.get(key).snapshots.push({date:row.snapshot_date,followers:Number(row.followers)||0,impressions:Number(row.impressions)||0,reach:Number(row.reach)||0,engagements:Number(row.engagements)||0,videoViews:Number(row.video_views)||0,source:row.source||"manual"});
 }
 const accounts=[...groups.values()].map(item=>{
  item.snapshots.sort((a,b)=>b.date.localeCompare(a.date));
  const latest=item.snapshots[0],previous=item.snapshots[1]||null;
  return{platform:item.platform,accountId:item.accountId,channelId:item.channelId,name:item.name,snapshotCount:item.snapshots.length,latest,previous,followerChange:previous?latest.followers-previous.followers:null,engagementRate:latest.reach>0?Number((latest.engagements/latest.reach*100).toFixed(2)):null};
 }).sort((a,b)=>a.platform.localeCompare(b.platform)||a.name.localeCompare(b.name));
 const summary={accountsTracked:accounts.length,totalSnapshots:accounts.reduce((n,x)=>n+x.snapshotCount,0),followersLatest:accounts.reduce((n,x)=>n+x.latest.followers,0),reachLatest:accounts.reduce((n,x)=>n+x.latest.reach,0),videoViewsLatest:accounts.reduce((n,x)=>n+x.latest.videoViews,0),accountsWithPreviousSnapshot:accounts.filter(x=>x.previous).length};
 return json({ok:true,workspaceId:access.workspaceId,summary,accounts,note:"Audience metrics are based only on manually recorded workspace snapshots. No live platform analytics, audience demographics or verified earnings are inferred."});
}
