import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT p.id product_id,p.name,p.sku,p.stock,COALESCE(r.threshold,0) threshold,COALESCE(r.enabled,0) enabled,r.id rule_id FROM v2_products p LEFT JOIN v2_stock_alert_rules r ON r.product_id=p.id AND r.workspace_id=p.workspace_id WHERE p.workspace_id=? ORDER BY p.name COLLATE NOCASE LIMIT 500").bind(w.workspaceId).all();
 const items=(r.results||[]).map(x=>({...x,low_stock:Boolean(Number(x.enabled)&&Number(x.stock)<=Number(x.threshold))}));
 return json({ok:true,items,lowStockCount:items.filter(x=>x.low_stock).length,workspace:w.workspace});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),productId=text(b?.productId,80),threshold=Number(b?.threshold),enabled=b?.enabled===false?0:1;
 if(!productId||!Number.isFinite(threshold)||threshold<0||threshold>1000000000)return fail("Product aur valid non-negative threshold zaroori hain");
 const p=await env.DB.prepare("SELECT id FROM v2_products WHERE id=? AND workspace_id=?").bind(productId,w.workspaceId).first();
 if(!p)return fail("Product not found in this workspace",404);
 const rid=id();
 await env.DB.prepare("INSERT INTO v2_stock_alert_rules(id,workspace_id,product_id,threshold,enabled,created_by) VALUES(?,?,?,?,?,?) ON CONFLICT(workspace_id,product_id) DO UPDATE SET threshold=excluded.threshold,enabled=excluded.enabled,updated_at=CURRENT_TIMESTAMP").bind(rid,w.workspaceId,productId,threshold,enabled,a.user.id).run();
 await audit(env,a.user.id,"stock_alert.rule_upsert","stock_alert_rule",rid);
 return json({ok:true,productId,threshold,enabled:Boolean(enabled)});
}
