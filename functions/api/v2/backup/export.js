import {json,requireUser} from "../../../_v2/shared.js";
export async function onRequestGet({request,env}) {
 const a=await requireUser(request,env); if(a.response)return a.response;
 const uid=a.user.id;
 const tables=["v2_products","v2_customers","v2_orders","v2_order_items","v2_inventory_movements","v2_ledger_entries","v2_social_drafts","v2_approvals"];
 const data={format:"farhan-ai-v2-export",version:1,exportedAt:new Date().toISOString(),owner:{id:a.user.id,email:a.user.email,displayName:a.user.display_name},tables:{}};
 for(const table of tables){
  const ownerCol=table==="v2_order_items"?"order_id": "user_id";
  let sql;
  if(table==="v2_order_items") sql="SELECT i.* FROM v2_order_items i JOIN v2_orders o ON o.id=i.order_id WHERE o.user_id=? ORDER BY i.rowid";
  else sql="SELECT * FROM "+table+" WHERE user_id=? ORDER BY rowid";
  const r=await env.DB.prepare(sql).bind(uid).all(); data.tables[table]=r.results;
 }
 return new Response(JSON.stringify(data,null,2),{headers:{"content-type":"application/json; charset=utf-8","content-disposition":'attachment; filename="farhan-ai-backup-'+new Date().toISOString().slice(0,10)+'.json"',"cache-control":"no-store"}});
}