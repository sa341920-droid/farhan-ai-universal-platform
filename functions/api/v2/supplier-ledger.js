import {json,fail,body,id,text,requireUser,requireWorkspace,audit} from "../../../_v2/shared.js";
const managers=new Set(["owner","admin","manager"]);
const types=new Set(["bill","payment","credit_note","debit_adjustment","credit_adjustment"]);
const states=new Set(["pending","verified","rejected"]);
const dateOk=v=>{if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(v))return false;const d=new Date(v+"T00:00:00Z");return !Number.isNaN(d.valueOf())&&d.toISOString().slice(0,10)===v};
const amount=v=>{const n=Number(v);return Number.isFinite(n)&&n>0&&n<=1e12?Math.round((n+Number.EPSILON)*100)/100:null};
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const u=new URL(request.url),supplierId=text(u.searchParams.get("supplier_id"),64),status=text(u.searchParams.get("status"),16);
 if(status&&!states.has(status))return fail("Invalid ledger status");
 let sql="SELECT l.id,l.supplier_id,s.name AS supplier_name,l.entry_number,l.entry_type,l.amount,l.currency,l.transaction_date,l.reference_code,l.description,l.status,l.created_by,l.reviewed_by,l.reviewed_at,l.created_at FROM v2_supplier_ledger_entries l JOIN v2_suppliers s ON s.id=l.supplier_id AND s.workspace_id=l.workspace_id WHERE l.workspace_id=?";
 const args=[w.workspaceId];if(supplierId){sql+=" AND l.supplier_id=?";args.push(supplierId)}if(status){sql+=" AND l.status=?";args.push(status)}sql+=" ORDER BY l.transaction_date DESC,l.created_at DESC LIMIT 500";
 const [items,totals]=await Promise.all([
  env.DB.prepare(sql).bind(...args).all(),
  env.DB.prepare("SELECT l.supplier_id,s.name AS supplier_name,l.currency,COALESCE(SUM(CASE WHEN l.status='verified' AND l.entry_type IN ('bill','debit_adjustment') THEN l.amount WHEN l.status='verified' AND l.entry_type IN ('payment','credit_note','credit_adjustment') THEN -l.amount ELSE 0 END),0) AS payable_balance,COALESCE(SUM(CASE WHEN l.status='pending' THEN l.amount ELSE 0 END),0) AS pending_amount FROM v2_supplier_ledger_entries l JOIN v2_suppliers s ON s.id=l.supplier_id AND s.workspace_id=l.workspace_id WHERE l.workspace_id=? GROUP BY l.supplier_id,l.currency ORDER BY s.name,l.currency").bind(w.workspaceId).all()
 ]);
 return json({ok:true,items:items.results||[],balances:totals.results||[],note:"Only manually verified entries affect payable balances. Pending entries are shown separately. Currency balances are not combined; bank/wallet reconciliation is not connected."});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.workspaceRole))return fail("Workspace manager permission required",403);
 const b=await body(request),supplierId=text(b?.supplier_id,64),entryType=text(b?.entry_type,24),value=amount(b?.amount),currency=text(b?.currency||"PKR",3).toUpperCase(),date=text(b?.transaction_date,10);
 if(!supplierId||!types.has(entryType)||value===null||!/^[A-Z]{3}$/.test(currency)||!dateOk(date))return fail("Valid supplier, entry type, positive amount, ISO currency and date are required");
 const supplier=await env.DB.prepare("SELECT id,status FROM v2_suppliers WHERE id=? AND workspace_id=?").bind(supplierId,w.workspaceId).first();
 if(!supplier)return fail("Supplier not found in this workspace",404);
 if(supplier.status!=="active")return fail("Inactive supplier cannot receive new ledger entries",409);
 const entryId=id(),entryNumber=text(b?.entry_number,64)||("SL-"+date.replaceAll("-","")+"-"+entryId.slice(0,8).toUpperCase());
 try{await env.DB.prepare("INSERT INTO v2_supplier_ledger_entries(id,workspace_id,supplier_id,entry_number,entry_type,amount,currency,transaction_date,reference_code,description,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind(entryId,w.workspaceId,supplierId,entryNumber,entryType,value,currency,date,text(b?.reference_code,160)||null,text(b?.description,2000),a.user.id).run()}
 catch{return fail("Ledger entry could not be saved; entry number may already exist",409)}
 await audit(env,a.user.id,"supplier_ledger.create","supplier_ledger_entry",entryId);
 return json({ok:true,id:entryId,entry_number:entryNumber,status:"pending",note:"Saved as pending; payable balance changes only after manual verification."},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.workspaceRole))return fail("Workspace manager permission required",403);
 const b=await body(request),entryId=text(b?.id,64),next=text(b?.status,16),reference=text(b?.reference_code,160);
 if(!entryId||!["verified","rejected"].includes(next))return fail("Entry id and verified/rejected status required");
 if(next==="verified"&&!reference)return fail("Reference/evidence code required before verification");
 const row=await env.DB.prepare("SELECT id,status FROM v2_supplier_ledger_entries WHERE id=? AND workspace_id=?").bind(entryId,w.workspaceId).first();
 if(!row)return fail("Ledger entry not found in this workspace",404);
 if(row.status!=="pending")return fail("Only pending entries can be reviewed",409);
 const r=await env.DB.prepare("UPDATE v2_supplier_ledger_entries SET status=?,reference_code=COALESCE(?,reference_code),reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=? AND status='pending'").bind(next,reference||null,a.user.id,entryId,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Entry changed; refresh and retry",409);
 await audit(env,a.user.id,"supplier_ledger."+next,"supplier_ledger_entry",entryId);
 return json({ok:true,id:entryId,status:next});
}
