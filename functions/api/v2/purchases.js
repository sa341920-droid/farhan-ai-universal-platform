import {json,fail,body,id,text,requireUser,requireWorkspace,audit} from "../../_v2/shared.js";
const managers=new Set(["owner","admin","manager"]);
const dateOk=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+"T00:00:00Z");return !Number.isNaN(d.valueOf())&&d.toISOString().slice(0,10)===v};
const amount=v=>Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1e12;
const transitions={draft:["ordered","cancelled"],ordered:["cancelled"],partially_received:[],received:[],cancelled:[]};
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const [orders,items]=await Promise.all([
  env.DB.prepare("SELECT o.id,o.order_number,o.supplier_id,s.name AS supplier_name,o.status,o.order_date,o.expected_date,o.currency,o.notes,o.created_at FROM v2_purchase_orders o JOIN v2_suppliers s ON s.id=o.supplier_id AND s.workspace_id=o.workspace_id WHERE o.workspace_id=? ORDER BY o.created_at DESC LIMIT 300").bind(w.workspaceId).all(),
  env.DB.prepare("SELECT i.id,i.order_id,i.product_id,p.name AS product_name,i.description,i.quantity,i.received_quantity,i.unit_cost FROM v2_purchase_order_items i LEFT JOIN v2_products p ON p.id=i.product_id AND p.workspace_id=i.workspace_id WHERE i.workspace_id=? ORDER BY i.created_at LIMIT 1000").bind(w.workspaceId).all()
 ]);
 const grouped={};for(const item of items.results||[])(grouped[item.order_id]??=[]).push(item);
 return json({ok:true,items:(orders.results||[]).map(o=>({...o,lines:grouped[o.id]||[],total:(grouped[o.id]||[]).reduce((s,x)=>s+Number(x.quantity)*Number(x.unit_cost),0)}))});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.workspaceRole))return fail("Workspace manager permission required",403);
 const b=await body(request),supplierId=text(b?.supplier_id,64),orderDate=text(b?.order_date,10),expected=text(b?.expected_date,10),currency=text(b?.currency||"PKR",3).toUpperCase(),lines=Array.isArray(b?.items)?b.items.slice(0,50):[];
 if(!supplierId||!dateOk(orderDate)||(expected&&!dateOk(expected))||(expected&&expected<orderDate)||!/^[A-Z]{3}$/.test(currency)||!lines.length)return fail("Valid supplier, dates, currency and at least one line item are required");
 const supplier=await env.DB.prepare("SELECT id FROM v2_suppliers WHERE id=? AND workspace_id=? AND status='active'").bind(supplierId,w.workspaceId).first();if(!supplier)return fail("Active supplier not found in this workspace",404);
 const prepared=[];for(const line of lines){const productId=text(line?.product_id,64)||null,description=text(line?.description,500),quantity=Number(line?.quantity),unitCost=Number(line?.unit_cost);if(!description||!Number.isFinite(quantity)||quantity<=0||quantity>1e9||!amount(unitCost))return fail("Each purchase line needs description, positive quantity and non-negative unit cost");if(productId&&!await env.DB.prepare("SELECT id FROM v2_products WHERE id=? AND workspace_id=?").bind(productId,w.workspaceId).first())return fail("Product not found in this workspace",404);prepared.push({id:id(),productId,description,quantity,unitCost})}
 const orderId=id(),number=text(b?.order_number,64)||("PO-"+orderDate.replaceAll("-","")+"-"+orderId.slice(0,8).toUpperCase());
 const statements=[env.DB.prepare("INSERT INTO v2_purchase_orders(id,workspace_id,order_number,supplier_id,status,order_date,expected_date,currency,notes,created_by) VALUES(?,?,?,?,'draft',?,?,?,?,?)").bind(orderId,w.workspaceId,number,supplierId,orderDate,expected||null,currency,text(b?.notes,2000),a.user.id),...prepared.map(x=>env.DB.prepare("INSERT INTO v2_purchase_order_items(id,workspace_id,order_id,product_id,description,quantity,unit_cost) VALUES(?,?,?,?,?,?,?)").bind(x.id,w.workspaceId,orderId,x.productId,x.description,x.quantity,x.unitCost))];
 try{await env.DB.batch(statements)}catch{return fail("Purchase order could not be saved; check supplier, product and unique order number",409)}
 await audit(env,a.user.id,"purchase_order.create","purchase_order",orderId);return json({ok:true,id:orderId,order_number:number,status:"draft",line_count:prepared.length},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.workspaceRole))return fail("Workspace manager permission required",403);
 const b=await body(request),orderId=text(b?.id,64);if(!orderId)return fail("Purchase order id required");
 if(b?.receive_quantity!==undefined){
  const itemId=text(b.item_id,64),qty=Number(b.receive_quantity),reference=text(b.reference_code,160);if(!itemId||!Number.isFinite(qty)||qty<=0||qty>1e9)return fail("Purchase item and positive receive quantity required");
  const item=await env.DB.prepare("SELECT i.id,i.order_id,i.quantity,i.received_quantity,i.product_id,o.status FROM v2_purchase_order_items i JOIN v2_purchase_orders o ON o.id=i.order_id AND o.workspace_id=i.workspace_id WHERE i.id=? AND i.order_id=? AND i.workspace_id=?").bind(itemId,orderId,w.workspaceId).first();
  if(!item)return fail("Purchase order item not found in this workspace",404);if(!["ordered","partially_received"].includes(item.status))return fail("Order must be ordered before receiving",409);
  if(qty>Number(item.quantity)-Number(item.received_quantity))return fail("Receive quantity exceeds outstanding quantity",409);
  const receiptId=id(),r=await env.DB.prepare("UPDATE v2_purchase_order_items SET received_quantity=received_quantity+?,last_receipt_id=?,last_received_by=?,last_receipt_reference=? WHERE id=? AND order_id=? AND workspace_id=? AND received_quantity+?<=quantity").bind(qty,receiptId,a.user.id,reference||("PO-RECEIPT-"+receiptId.slice(0,8)),itemId,orderId,w.workspaceId,qty).run();
  if(!(r.meta?.changes>0))return fail("Purchase item changed; refresh and retry",409);
  const summary=await env.DB.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN received_quantity>=quantity THEN 1 ELSE 0 END) AS complete FROM v2_purchase_order_items WHERE order_id=? AND workspace_id=?").bind(orderId,w.workspaceId).first();
  const next=Number(summary?.complete||0)>=Number(summary?.total||0)?"received":"partially_received";
  await env.DB.prepare("UPDATE v2_purchase_orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(next,orderId,w.workspaceId).run();
  await audit(env,a.user.id,"purchase_order.receive","purchase_order",orderId);return json({ok:true,order_id:orderId,status:next,received_quantity:qty,stock_updated:Boolean(item.product_id),receipt_id:receiptId});
 }
 const next=text(b?.status,24),current=await env.DB.prepare("SELECT status FROM v2_purchase_orders WHERE id=? AND workspace_id=?").bind(orderId,w.workspaceId).first();
 if(!current)return fail("Purchase order not found in this workspace",404);if(!transitions[current.status]?.includes(next))return fail("Invalid purchase order status transition",409);
 if(next==="cancelled"){const received=await env.DB.prepare("SELECT COALESCE(SUM(received_quantity),0) AS qty FROM v2_purchase_order_items WHERE order_id=? AND workspace_id=?").bind(orderId,w.workspaceId).first();if(Number(received?.qty||0)>0)return fail("An order with received stock cannot be cancelled",409)}
 const r=await env.DB.prepare("UPDATE v2_purchase_orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=? AND status=?").bind(next,orderId,w.workspaceId,current.status).run();if(!(r.meta?.changes>0))return fail("Purchase order changed; refresh and retry",409);
 await audit(env,a.user.id,"purchase_order."+next,"purchase_order",orderId);return json({ok:true,id:orderId,status:next});
}
