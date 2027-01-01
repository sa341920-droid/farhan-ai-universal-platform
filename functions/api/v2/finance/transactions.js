import {json,fail,body,id,text,requireUser,requireWorkspace,audit} from "../../../_v2/shared.js";
const managers=new Set(["owner","admin","manager"]);
const paymentStates=new Set(["estimated","pending","received","unpaid","paid","refunded","void"]);
const payoutStates=new Set(["not_applicable","pending","paid","failed"]);
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
function amount(v){const n=Number(v);return Number.isFinite(n)&&n>=0?round(n):null}
function dateOnly(v){const s=text(v,10);return /^\d{4}-\d{2}-\d{2}$/.test(s)?s:new Date().toISOString().slice(0,10)}
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const wid=w.workspaceId;
 const [items,totals]=await Promise.all([
  env.DB.prepare("SELECT f.*,c.name AS channel_name FROM v2_financial_transactions f LEFT JOIN v2_channels c ON c.id=f.channel_id WHERE f.workspace_id=? ORDER BY f.transaction_date DESC,f.created_at DESC LIMIT 200").bind(wid).all(),
  env.DB.prepare("SELECT currency,COALESCE(SUM(CASE WHEN direction='income' AND verified=1 AND payment_status='received' THEN net_amount ELSE 0 END),0) actual_income,COALESCE(SUM(CASE WHEN direction='expense' AND verified=1 AND payment_status='paid' THEN net_amount ELSE 0 END),0) actual_expenses,COALESCE(SUM(CASE WHEN direction='income' AND (verified=0 OR payment_status IN ('estimated','pending')) AND payment_status!='void' THEN net_amount ELSE 0 END),0) expected_income,COALESCE(SUM(CASE WHEN direction='expense' AND (verified=0 OR payment_status IN ('unpaid','pending')) AND payment_status!='void' THEN net_amount ELSE 0 END),0) pending_expenses FROM v2_financial_transactions WHERE workspace_id=? GROUP BY currency ORDER BY currency").bind(wid).all()
 ]);
 const t=totals||{};
 const byCurrency=(t.results||[]).map(x=>({currency:x.currency,actualIncome:Number(x.actual_income||0),actualExpenses:Number(x.actual_expenses||0),actualNet:Number(x.actual_income||0)-Number(x.actual_expenses||0),expectedIncome:Number(x.expected_income||0),pendingExpenses:Number(x.pending_expenses||0)}));
 return json({ok:true,workspaceId:wid,items:items.results||[],summary:{byCurrency},note:"Only verified received income and verified paid expenses count as actual. Currency totals are kept separate; no cross-currency addition is performed."});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.workspaceRole))return fail("Workspace manager permission required to create financial records",403);
 const b=await body(request),direction=text(b?.direction,10),source=text(b?.source,100),currency=text(b?.currency||"PKR",3).toUpperCase();
 const gross=amount(b?.gross_amount),platform=amount(b?.platform_fee??0),processing=amount(b?.processing_fee??0),refunds=amount(b?.refunds??0),taxes=amount(b?.taxes??0),rate=Number(b?.exchange_rate??1);
 if(!["income","expense"].includes(direction)||!source||gross===null||gross<=0||platform===null||processing===null||refunds===null||taxes===null)return fail("Valid direction, source and non-negative amounts are required");
 if(!/^[A-Z]{3}$/.test(currency)||!Number.isFinite(rate)||rate<=0)return fail("Valid ISO currency code and positive exchange rate required");
 if(refunds>gross)return fail("Refunds cannot exceed gross amount");
 const payment=text(b.payment_status|| (direction==="income"?"pending":"unpaid"),20),payout=text(b.payout_status||(direction==="income"?"pending":"not_applicable"),20);
 if(!paymentStates.has(payment)||!payoutStates.has(payout))return fail("Invalid payment or payout status");
 if(direction==="income"&&!["estimated","pending","received","refunded","void"].includes(payment))return fail("Invalid income payment status");
 if(direction==="expense"&&!["pending","unpaid","paid","void"].includes(payment))return fail("Invalid expense payment status");
 if(direction==="expense"&&(platform||processing||refunds||taxes))return fail("For expenses, enter the total cost as gross amount; fees/refunds/taxes fields are reserved for income breakdown");
 const net=direction==="income"?round(gross-platform-processing-refunds-taxes):gross;
 if(net<0)return fail("Fees, refunds and taxes cannot exceed gross income");
 const channel=text(b.channel_id,64)||null;
 if(channel&&!await env.DB.prepare("SELECT id FROM v2_channels WHERE id=? AND workspace_id=?").bind(channel,w.workspaceId).first())return fail("Channel is outside the active workspace",403);
 const tid=id();
 await env.DB.prepare("INSERT INTO v2_financial_transactions(id,workspace_id,channel_id,direction,source,counterparty,reference_code,description,gross_amount,platform_fee,processing_fee,refunds,taxes,net_amount,currency,exchange_rate,payment_status,payout_status,transaction_date,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(tid,w.workspaceId,channel,direction,source,text(b.counterparty,200)||null,text(b.reference_code,200)||null,text(b.description,2000)||null,gross,platform,processing,refunds,taxes,net,currency,rate,payment,payout,dateOnly(b.transaction_date),a.user.id).run();
 await audit(env,a.user.id,"finance.transaction.create","financial_transaction",tid);
 return json({ok:true,id:tid,net_amount:net,currency,verified:false,note:"Record saved as unverified; it is not counted as actual income or expense."},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.workspaceRole))return fail("Workspace manager permission required",403);
 const b=await body(request),tid=text(b?.id,64);if(!tid)return fail("Transaction id required");
 const row=await env.DB.prepare("SELECT id,payment_status,verified FROM v2_financial_transactions WHERE id=? AND workspace_id=?").bind(tid,w.workspaceId).first();
 if(!row)return fail("Transaction not found",404);
 if(b.verified===true){
  if(!text(b.reference_code,200))return fail("Evidence/reference code is required before verification");
  if(!["received","paid"].includes(row.payment_status))return fail("Only received income or paid expenses can be verified");
  await env.DB.prepare("UPDATE v2_financial_transactions SET verified=1,reference_code=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(text(b.reference_code,200),tid,w.workspaceId).run();
 }else if(b.verified===false){
  await env.DB.prepare("UPDATE v2_financial_transactions SET verified=0,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(tid,w.workspaceId).run();
 }else if(b.payment_status!==undefined){
  const state=text(b.payment_status,20);if(!paymentStates.has(state))return fail("Invalid payment status");
  await env.DB.prepare("UPDATE v2_financial_transactions SET payment_status=?,verified=0,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(state,tid,w.workspaceId).run();
 }else return fail("Provide verified or payment_status");
 await audit(env,a.user.id,"finance.transaction.update","financial_transaction",tid);
 return json({ok:true,id:tid});
}
