import {json,fail,requireUser,requireWorkspace,requireWorkspacePermission} from "../../_v2/shared.js";
export async function onRequestGet({request,env}){
 const auth=await requireUser(request,env);if(auth.response)return auth.response;
 const workspace=await requireWorkspace(request,env,auth.user);if(workspace.response)return workspace.response;
 for(const key of ["products.read","customers.read","orders.read","ledger.read"]){
  const denied=await requireWorkspacePermission(env,workspace.workspaceId,workspace.workspaceRole,key);if(denied)return denied;
 }
 const wid=workspace.workspaceId;
 const [products,customers,orders,finance,recent]=await Promise.all([
  env.DB.prepare("SELECT COUNT(*) AS count FROM v2_products WHERE workspace_id=?").bind(wid).first(),
  env.DB.prepare("SELECT COUNT(*) AS count FROM v2_customers WHERE workspace_id=?").bind(wid).first(),
  env.DB.prepare("SELECT COUNT(*) AS count,COALESCE(SUM(total),0) AS total_value,COALESCE(SUM(total-paid),0) AS receivables FROM v2_orders WHERE workspace_id=?").bind(wid).first(),
  env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN verified=1 AND entry_type IN ('income','payment') THEN amount ELSE 0 END),0) AS verified_income,COALESCE(SUM(CASE WHEN verified=1 AND entry_type IN ('expense','refund') THEN amount ELSE 0 END),0) AS verified_expense,COUNT(CASE WHEN verified=0 THEN 1 END) AS unverified_entries FROM v2_ledger_entries WHERE workspace_id=?").bind(wid).first(),
  env.DB.prepare("SELECT id,order_number,status,total,paid,created_at FROM v2_orders WHERE workspace_id=? ORDER BY created_at DESC LIMIT 8").bind(wid).all()
 ]);
 return json({ok:true,workspace:{id:workspace.workspaceId,name:workspace.workspace.name,role:workspace.workspaceRole},metrics:{products:Number(products?.count||0),customers:Number(customers?.count||0),orders:Number(orders?.count||0),order_value:Number(orders?.total_value||0),receivables:Number(orders?.receivables||0),verified_income:Number(finance?.verified_income||0),verified_expense:Number(finance?.verified_expense||0),verified_net:Number(finance?.verified_income||0)-Number(finance?.verified_expense||0),unverified_entries:Number(finance?.unverified_entries||0)},recent_orders:recent.results||[],note:"Finance totals include verified ledger entries only. Order value and receivables are operational totals, not verified cash."});
}
