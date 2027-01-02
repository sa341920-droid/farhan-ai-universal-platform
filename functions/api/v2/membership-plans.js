import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const periods=new Set(["monthly","yearly","lifetime"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT p.id,p.name,p.description,p.price,p.currency,p.billing_period,p.benefits_json,p.status,p.created_at,p.updated_at,COUNT(m.id) member_count FROM v2_membership_plans p LEFT JOIN v2_community_memberships m ON m.plan_id=p.id AND m.workspace_id=p.workspace_id WHERE p.workspace_id=? GROUP BY p.id ORDER BY p.name").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),name=text(b?.name,120),description=text(b?.description,2000),price=Number(b?.price??0),currency=text(b?.currency||"PKR",3).toUpperCase(),period=text(b?.billingPeriod||"monthly",20);
 const benefits=Array.isArray(b?.benefits)?b.benefits.map(x=>text(x,180)).filter(Boolean).slice(0,50):[];
 if(!name||!Number.isFinite(price)||price<0||currency.length!==3||!periods.has(period))return fail("Plan name, non-negative price and valid billing period are required");
 const pid=id();
 try{await env.DB.prepare("INSERT INTO v2_membership_plans(id,workspace_id,name,description,price,currency,billing_period,benefits_json,created_by) VALUES(?,?,?,?,?,?,?,?,?)").bind(pid,w.workspaceId,name,description,price,currency,period,JSON.stringify(benefits),a.user.id).run()}
 catch{return fail("Membership plan already exists",409)}
 await audit(env,a.user.id,"membership_plan.create","membership_plan",pid);
 return json({ok:true,id:pid,status:"active"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),pid=text(b?.id,64),status=text(b?.status,20);
 if(!pid||!["active","archived"].includes(status))return fail("Plan id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_membership_plans SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,pid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Membership plan not found",404);
 await audit(env,a.user.id,"membership_plan.update","membership_plan",pid);
 return json({ok:true,id:pid,status});
}
