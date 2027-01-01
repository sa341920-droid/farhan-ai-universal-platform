import {json,requireUser} from "../../../_v2/shared.js";
export async function onRequestGet({request,env}) {
 const a=await requireUser(request,env); if(a.response)return a.response;
 const uid=a.user.id;
 const [products,customers,orders,ledger,stock]=await Promise.all([
  env.DB.prepare("SELECT COUNT(*) count FROM v2_products WHERE user_id=?").bind(uid).first(),
  env.DB.prepare("SELECT COUNT(*) count FROM v2_customers WHERE user_id=?").bind(uid).first(),
  env.DB.prepare("SELECT COUNT(*) count FROM v2_orders WHERE user_id=?").bind(uid).first(),
  env.DB.prepare("SELECT entry_type,COALESCE(SUM(amount),0) total,COUNT(*) count FROM v2_ledger_entries WHERE user_id=? AND verified=1 GROUP BY entry_type").bind(uid).all(),
  env.DB.prepare("SELECT COALESCE(SUM(stock),0) units FROM v2_products WHERE user_id=?").bind(uid).first()
 ]);
 const sums={income:0,expense:0,payment:0,refund:0};
 for(const x of ledger.results){sums[x.entry_type]=Number(x.total||0)}
 return json({ok:true,counts:{products:products.count,customers:customers.count,orders:orders.count,stockUnits:stock.units},verifiedLedger:sums,verifiedNet:sums.income+sums.payment-sums.expense-sums.refund,unverifiedEntries:(await env.DB.prepare("SELECT COUNT(*) count FROM v2_ledger_entries WHERE user_id=? AND verified=0").bind(uid).first()).count});
}