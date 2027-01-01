import {json,requireUser,requireWorkspace} from "../../../_v2/shared.js";
export async function onRequestGet({request,env}) {
 const a=await requireUser(request,env); if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user); if(w.response)return w.response;
 const wid=w.workspaceId;
 const [products,customers,orders,ledger,stock,unverified]=await Promise.all([
  env.DB.prepare("SELECT COUNT(*) count FROM v2_products WHERE workspace_id=?").bind(wid).first(),
  env.DB.prepare("SELECT COUNT(*) count FROM v2_customers WHERE workspace_id=?").bind(wid).first(),
  env.DB.prepare("SELECT COUNT(*) count FROM v2_orders WHERE workspace_id=?").bind(wid).first(),
  env.DB.prepare("SELECT entry_type,COALESCE(SUM(amount),0) total,COUNT(*) count FROM v2_ledger_entries WHERE workspace_id=? AND verified=1 GROUP BY entry_type").bind(wid).all(),
  env.DB.prepare("SELECT COALESCE(SUM(stock),0) units FROM v2_products WHERE workspace_id=?").bind(wid).first(),
  env.DB.prepare("SELECT COUNT(*) count FROM v2_ledger_entries WHERE workspace_id=? AND verified=0").bind(wid).first()
 ]);
 const sums={income:0,expense:0,payment:0,refund:0};
 for(const x of ledger.results){sums[x.entry_type]=Number(x.total||0)}
 return json({ok:true,workspace:w.workspace,counts:{products:products.count,customers:customers.count,orders:orders.count,stockUnits:stock.units},verifiedLedger:sums,verifiedNet:sums.income-sums.expense,unverifiedEntries:unverified.count});
}
