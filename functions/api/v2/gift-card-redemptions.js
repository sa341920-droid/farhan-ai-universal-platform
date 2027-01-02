import {json,fail,body,id,text,hash,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),code=text(b?.code,80).toUpperCase(),amount=Number(b?.amount),reference=text(b?.reference,120),notes=text(b?.notes,1000);
 if(!code||!Number.isFinite(amount)||amount<=0)return fail("Gift card code and redemption amount are required");
 const card=await env.DB.prepare("SELECT id,balance,status,expires_at FROM v2_gift_cards WHERE workspace_id=? AND code_hash=?").bind(w.workspaceId,await hash(code)).first();
 if(!card)return fail("Gift card not found",404);
 if(card.status!=="active")return fail("Gift card is not active",409);
 if(card.expires_at&&new Date(card.expires_at).getTime()<=Date.now())return fail("Gift card has expired",409);
 if(Number(card.balance)<amount)return fail("Gift card balance is insufficient",409);
 const tid=id();
 try{await env.DB.prepare("INSERT INTO v2_gift_card_transactions(id,workspace_id,gift_card_id,transaction_type,amount,reference,notes,created_by) VALUES(?,?,?,'redeem',?,?,?,?)").bind(tid,w.workspaceId,card.id,amount,reference,notes,a.user.id).run()}
 catch{return fail("Gift card redemption rejected; recheck balance and status",409)}
 const updated=await env.DB.prepare("SELECT balance,status FROM v2_gift_cards WHERE id=? AND workspace_id=?").bind(card.id,w.workspaceId).first();
 await audit(env,a.user.id,"gift_card.redeem","gift_card_transaction",tid);
 return json({ok:true,id:tid,giftCardId:card.id,balance:Number(updated?.balance??Math.max(0,Number(card.balance)-amount)),status:updated?.status||"active"},201);
}
