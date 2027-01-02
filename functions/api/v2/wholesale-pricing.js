import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const productId=text(new URL(request.url).searchParams.get("product_id"),64);
 let sql="SELECT t.id,t.product_id,p.name product_name,t.min_quantity,t.unit_price,t.active,t.created_at,t.updated_at FROM v2_wholesale_price_tiers t JOIN v2_products p ON p.id=t.product_id AND p.workspace_id=t.workspace_id WHERE t.workspace_id=?";
 const args=[w.workspaceId];if(productId){sql+=" AND t.product_id=?";args.push(productId)}sql+=" ORDER BY p.name,t.min_quantity LIMIT 1000";
 const r=await env.DB.prepare(sql).bind(...args).all();return json({ok:true,workspace:w.workspace,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),productId=text(b?.productId,64),minQuantity=Number(b?.minQuantity),unitPrice=Number(b?.unitPrice);
 if(!productId||!Number.isInteger(minQuantity)||minQuantity<2||!Number.isFinite(unitPrice)||unitPrice<0)return fail("Product, minimum quantity (2 or more) and valid unit price are required");
 const p=await env.DB.prepare("SELECT id FROM v2_products WHERE id=? AND workspace_id=?").bind(productId,w.workspaceId).first();
 if(!p)return fail("Product not found",404);
 const tid=id();
 try{await env.DB.prepare("INSERT INTO v2_wholesale_price_tiers(id,workspace_id,product_id,min_quantity,unit_price,created_by) VALUES(?,?,?,?,?,?)").bind(tid,w.workspaceId,productId,minQuantity,unitPrice,a.user.id).run()}
 catch{return fail("A wholesale tier with this minimum quantity already exists for the product",409)}
 await audit(env,a.user.id,"wholesale_tier.create","wholesale_price_tier",tid);
 return json({ok:true,id:tid,productId,minQuantity,unitPrice,active:true},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),tid=text(b?.id,64);
 if(!tid)return fail("Wholesale tier id is required");
 const hasActive=Object.hasOwn(b||{},"active"),hasMin=Object.hasOwn(b||{},"minQuantity"),hasPrice=Object.hasOwn(b||{},"unitPrice");
 if(!hasActive&&!hasMin&&!hasPrice)return fail("No tier changes supplied");
 if(hasActive&&typeof b.active!=="boolean")return fail("Active must be true or false");
 const min=hasMin?Number(b.minQuantity):null,price=hasPrice?Number(b.unitPrice):null;
 if(hasMin&&(!Number.isInteger(min)||min<2))return fail("Minimum quantity must be an integer of 2 or more");
 if(hasPrice&&(!Number.isFinite(price)||price<0))return fail("Unit price must be zero or more");
 let r;try{r=await env.DB.prepare("UPDATE v2_wholesale_price_tiers SET active=CASE WHEN ?=1 THEN ? ELSE active END,min_quantity=CASE WHEN ?=1 THEN ? ELSE min_quantity END,unit_price=CASE WHEN ?=1 THEN ? ELSE unit_price END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(hasActive?1:0,hasActive?(b.active?1:0):0,hasMin?1:0,min,hasPrice?1:0,price,tid,w.workspaceId).run()}catch{return fail("A tier with this minimum quantity already exists for the product",409)}
 if(!(r.meta?.changes>0))return fail("Wholesale tier not found",404);
 await audit(env,a.user.id,"wholesale_tier.update","wholesale_price_tier",tid);
 return json({ok:true,id:tid,updated:true});
}
