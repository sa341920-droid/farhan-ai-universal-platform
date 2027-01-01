import {json,fail,body,id,text,passwordHash} from "../../../_v2/shared.js";

export async function onRequestPost({request,env}){
  if(!env.DB||!env.OWNER_SETUP_KEY)return fail("D1 or OWNER_SETUP_KEY missing",503);
  const n=await env.DB.prepare("SELECT COUNT(*) n FROM v2_users").first();
  if(Number(n?.n)>0)return fail("Owner setup is already closed",409);
  const b=await body(request);
  if(!b||b.setupKey!==env.OWNER_SETUP_KEY||!b.email||!b.name||String(b.password||"").length<12)return fail("Setup key, valid email, name and 12+ character password required");
  const email=text(b.email,254).toLowerCase();
  if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email))return fail("Valid email required");
  const allowedEmails=String(env.ACCESS_OWNER_EMAILS||"").split(/[\\s,;]+/).map(value=>value.trim().toLowerCase()).filter(Boolean);
  if(allowedEmails.length===0)return fail("Owner email allow-list is not configured",503);
  if(!allowedEmails.includes(email))return fail("This email is not authorized for owner setup",403);
  const salt=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,"0")).join("");
  const uid=id();
  try{
    await env.DB.prepare("INSERT INTO v2_users(id,email,display_name,password_hash,password_salt,role) VALUES(?,?,?,?,?,'owner')").bind(uid,email,text(b.name,100),await passwordHash(String(b.password),salt),salt).run();
    return json({ok:true,message:"Owner account created. Sign in to continue."},201);
  }catch{
    return fail("Owner setup failed; check migration and email uniqueness",409);
  }
}
