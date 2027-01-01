import {json,fail,body,id,text,requireUser,requireWorkspace,audit} from "../../_v2/shared.js";
const managers=new Set(["owner","admin","manager"]);
const transitions={draft:["confirmed","cancelled"],confirmed:["processing","cancelled"],processing:["packed","cancelled"],packed:["shipped","cancelled"],shipped:["delivered"],delivered:[],cancelled:[]};
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const status=text(new URL(request.url).searchParams.get("status"),24);if(status&&!Object.hasOwn(transitions,status))return fail("Invalid fulfilment status");
 let sql="SELECT o.id,o.order_number,o.customer_id,c.name AS customer_name,o.status,o.fulfillment_status,o.subtotal,o.discount,o.tax,o.total,o.paid,o.carrier,o.tracking_code,o.shipped_at,o.delivered_at,o.created_at FROM v2_orders o LEFT JOIN v2_customers c ON c.id=o.customer_id AND c.workspace_id=o.workspace_id WHERE o.workspace_id=?";
 const args=[w.workspaceId];if(status){sql+=" AND o.fulfillment_status=?";args.push(status)}sql+=" ORDER BY o.created_at DESC LIMIT 300";
 const [orders,history]=await Promise.all([env.DB.prepare(sql).bind(...args).all(),env.DB.prepare("SELECT h.id,h.order_id,h.from_status,h.to_status,h.note,h.carrier,h.tracking_code,h.created_by,h.created_at FROM v2_order_status_history h WHERE h.workspace_id=? ORDER BY h.created_at DESC LIMIT 1000").bind(w.workspaceId).all()]);
 const grouped={};for(const h of history.results||[])(grouped[h.order_id]??=[]).push(h);
 return json({ok:true,items:(orders.results||[]).map(o=>({...o,history:grouped[o.id]||[]}))});
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.workspaceRole))return fail("Workspace manager permission required",403);
 const b=await body(request),orderId=text(b?.id,64),next=text(b?.fulfillment_status,24);
 if(!orderId||!Object.hasOwn(transitions,next))return fail("Order id and valid fulfilment status required");
 const current=await env.DB.prepare("SELECT fulfillment_status FROM v2_orders WHERE id=? AND workspace_id=?").bind(orderId,w.workspaceId).first();
 if(!current)return fail("Order not found in this workspace",404);
 if(!transitions[current.fulfillment_status]?.includes(next))return fail("Invalid order fulfilment transition",409);
 const carrier=text(b?.carrier,120)||null,tracking=text(b?.tracking_code,160)||null,note=text(b?.note,1000),historyId=id();
 const update=env.DB.prepare("UPDATE v2_orders SET fulfillment_status=?,carrier=COALESCE(?,carrier),tracking_code=COALESCE(?,tracking_code),shipped_at=CASE WHEN ?='shipped' THEN CURRENT_TIMESTAMP ELSE shipped_at END,delivered_at=CASE WHEN ?='delivered' THEN CURRENT_TIMESTAMP ELSE delivered_at END WHERE id=? AND workspace_id=? AND fulfillment_status=?").bind(next,carrier,tracking,next,next,orderId,w.workspaceId,current.fulfillment_status);
 const history=env.DB.prepare("INSERT INTO v2_order_status_history(id,order_id,workspace_id,from_status,to_status,note,carrier,tracking_code,created_by) VALUES(?,?,?,?,?,?,?,?,?)").bind(historyId,orderId,w.workspaceId,current.fulfillment_status,next,note,carrier,tracking,a.user.id);
 const result=await env.DB.batch([update,history]);if(!(result?.[0]?.meta?.changes>0))return fail("Order changed; refresh and retry",409);
 await audit(env,a.user.id,"order.fulfilment."+next,"order",orderId);
 return json({ok:true,id:orderId,fulfillment_status:next,tracking_code:tracking,carrier});
}
