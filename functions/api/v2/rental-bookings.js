import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["reserved","out","returned","cancelled"]);
const validDate=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+"T00:00:00.000Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===s};
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT b.id,b.asset_id,a.asset_name,a.asset_code,b.customer_id,b.renter_name,b.renter_phone,b.start_date,b.end_date,b.daily_rate,b.deposit_amount,b.status,b.notes,b.created_at,b.updated_at FROM v2_rental_bookings b JOIN v2_rental_assets a ON a.id=b.asset_id AND a.workspace_id=b.workspace_id WHERE b.workspace_id=? ORDER BY b.start_date DESC LIMIT 1000").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),assetId=text(b?.assetId,64),customerId=text(b?.customerId,64)||null,name=text(b?.renterName,160),phone=text(b?.renterPhone,40),start=text(b?.startDate,10),end=text(b?.endDate,10),rate=Number(b?.dailyRate),deposit=Number(b?.depositAmount??0);
 if(!assetId||!name||!validDate(start)||!validDate(end)||end<start||!Number.isFinite(rate)||rate<0||!Number.isFinite(deposit)||deposit<0)return fail("Asset, renter, valid date range and non-negative rates are required");
 const asset=await env.DB.prepare("SELECT id,daily_rate,deposit_required,status FROM v2_rental_assets WHERE id=? AND workspace_id=?").bind(assetId,w.workspaceId).first();if(!asset||asset.status!=="active")return fail("Active rental asset not found",404);
 if(customerId){const c=await env.DB.prepare("SELECT id FROM v2_customers WHERE id=? AND workspace_id=?").bind(customerId,w.workspaceId).first();if(!c)return fail("Customer not found",404)}
 const bid=id();
 try{await env.DB.prepare("INSERT INTO v2_rental_bookings(id,workspace_id,asset_id,customer_id,renter_name,renter_phone,start_date,end_date,daily_rate,deposit_amount,notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").bind(bid,w.workspaceId,assetId,customerId,name,phone,start,end,rate,deposit,text(b?.notes,2000),a.user.id).run()}
 catch{return fail("Rental booking overlaps an existing booking or failed validation",409)}
 await audit(env,a.user.id,"rental_booking.create","rental_booking",bid);
 return json({ok:true,id:bid,status:"reserved"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),bid=text(b?.id,64),status=text(b?.status,20);
 if(!bid||!statuses.has(status))return fail("Booking id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_rental_bookings SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,bid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Rental booking not found",404);
 await audit(env,a.user.id,"rental_booking.update","rental_booking",bid);
 return json({ok:true,id:bid,status});
}
