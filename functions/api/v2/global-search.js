import {json,fail,text,requireUser,requireWorkspace} from "../../_v2/shared.js";
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const u=new URL(request.url),q=text(u.searchParams.get("q"),100);
 if(q.length<2)return fail("Enter at least 2 characters to search");
 const like="%"+q.replace(/[\\%_]/g,"\\$&")+"%";
 const [customers,products,orders]=await Promise.all([
  env.DB.prepare("SELECT id,'customer' type,name title,COALESCE(phone,'') detail FROM v2_customers WHERE workspace_id=? AND (name LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\') ORDER BY created_at DESC LIMIT 20").bind(w.workspaceId,like,like,like).all(),
  env.DB.prepare("SELECT id,'product' type,name title,COALESCE(sku,'') detail FROM v2_products WHERE workspace_id=? AND (name LIKE ? ESCAPE '\\' OR sku LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\') ORDER BY created_at DESC LIMIT 20").bind(w.workspaceId,like,like,like).all(),
  env.DB.prepare("SELECT id,'order' type,order_number title,COALESCE(status,'') detail FROM v2_orders WHERE workspace_id=? AND (order_number LIKE ? ESCAPE '\\' OR notes LIKE ? ESCAPE '\\') ORDER BY created_at DESC LIMIT 20").bind(w.workspaceId,like,like).all()
 ]);
 const items=[...(customers.results||[]),...(products.results||[]),...(orders.results||[])].slice(0,50);
 return json({ok:true,query:q,total:items.length,items});
}
