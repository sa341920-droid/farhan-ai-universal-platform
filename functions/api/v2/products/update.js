import {json,fail,body,text,requireUser,audit} from "../../../_v2/shared.js";
export async function onRequestPatch({request,env}) {
 const a=await requireUser(request,env); if(a.response)return a.response;
 const b=await body(request),name=text(b?.name,160),price=Number(b?.price),stock=Number(b?.stock);
 if(!b?.id||!name||!Number.isFinite(price)||price<0||!Number.isFinite(stock)||stock<0)return fail("Product id, name, valid price and stock required");
 const r=await env.DB.prepare("UPDATE v2_products SET name=?,sku=?,price=?,stock=?,description=? WHERE id=? AND user_id=?").bind(name,text(b.sku,80),price,stock,text(b.description,2000),b.id,a.user.id).run();
 if(r.meta?.changes)await audit(env,a.user.id,"product.update","product",b.id);
 return json({ok:true,changes:r.meta?.changes||0});
}