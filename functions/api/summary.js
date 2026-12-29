import { json } from "../_shared.js";
export async function onRequestGet({env}) {
  if (!env.DB) return json({error:"D1 binding DB is not configured"},503);
  const queries = [
    ["tasks","SELECT COUNT(*) n FROM tasks"],
    ["customers","SELECT COUNT(*) n FROM customers"],
    ["orders","SELECT COUNT(*) n FROM orders"],
    ["memory","SELECT COUNT(*) n FROM memory_items"],
    ["diagnostics","SELECT COUNT(*) n FROM diagnostic_events WHERE resolved=0"]
  ];
  const out={};
  for (const [key,sql] of queries) { try { out[key]=(await env.DB.prepare(sql).first())?.n ?? 0; } catch { out[key]=null; } }
  const money=await env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN entry_type='income' AND verified=1 THEN amount ELSE 0 END),0) income, COALESCE(SUM(CASE WHEN entry_type='expense' AND verified=1 THEN amount ELSE 0 END),0) expense FROM ledger").first();
  out.verifiedIncome=money?.income ?? 0; out.verifiedExpense=money?.expense ?? 0;
  out.verifiedNet=out.verifiedIncome-out.verifiedExpense;
  return json(out);
}
