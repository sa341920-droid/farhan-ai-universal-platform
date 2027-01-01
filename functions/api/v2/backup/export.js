import {json,requireUser,requireWorkspace} from "../../../_v2/shared.js";
export async function onRequestGet({request,env}) {
 const a=await requireUser(request,env); if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user); if(w.response)return w.response;
 const wid=w.workspaceId;
 const tables=["v2_products","v2_customers","v2_orders","v2_order_items","v2_inventory_movements","v2_ledger_entries","v2_social_drafts","v2_approvals"];
 const data={format:"farhan-ai-v2-workspace-export",version:2,exportedAt:new Date().toISOString(),workspace:w.workspace,owner:{id:a.user.id,email:a.user.email,displayName:a.user.display_name},tables:{}};
 for(const table of tables){
  const sql=table==="v2_order_items"?"SELECT * FROM v2_order_items WHERE workspace_id=? ORDER BY rowid":"SELECT * FROM "+table+" WHERE workspace_id=? ORDER BY rowid";
  const r=await env.DB.prepare(sql).bind(wid).all(); data.tables[table]=r.results;
 }
 return new Response(JSON.stringify(data,null,2),{headers:{"content-type":"application/json; charset=utf-8","content-disposition":'attachment; filename="farhan-ai-workspace-backup-'+new Date().toISOString().slice(0,10)+'.json"',"cache-control":"no-store"}});
}
