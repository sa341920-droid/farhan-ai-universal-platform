import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["active","maintenance","retired"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT id,asset_name,asset_code,description,daily_rate,deposit_required,status,created_at,updated_at FROM v2_rental_assets WHERE workspace_id=? ORDER BY asset_name LIMIT 500").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),name=text(b?.assetName,180),code=text(b?.assetCode,80),rate=Number(b?.dailyRate??0),deposit=Number(b?.depositRequired??0);
 if(!name||!code||!Number.isFinite(rate)||rate<0||!Number.isFinite(deposit)||deposit<0)return fail("Asset name, code and non-negative rates are required");
 const aid=id();
 try{await env.DB.prepare("INSERT INTO v2_rental_assets(id,workspace_id,asset_name,asset_code,description,daily_rate,deposit_required,created_by) VALUES(?,?,?,?,?,?,?,?)").bind(aid,w.workspaceId,name,code,text(b?.description,2000),rate,deposit,a.user.id).run()}
 catch{return fail("Asset code already exists in this workspace",409)}
 await audit(env,a.user.id,"rental_asset.create","rental_asset",aid);
 return json({ok:true,id:aid,status:"active"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),aid=text(b?.id,64),status=text(b?.status,20);
 if(!aid||!statuses.has(status))return fail("Asset id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_rental_assets SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,aid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Rental asset not found",404);
 await audit(env,a.user.id,"rental_asset.update","rental_asset",aid);
 return json({ok:true,id:aid,status});
}
