const enc=new TextEncoder();
export const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
export const fail=(message,status=400)=>json({ok:false,error:message},status);
export const id=()=>crypto.randomUUID();
export const text=(v,n=2000)=>String(v??"").trim().slice(0,n);
export const body=async req=>{try{return await req.json()}catch{return null}};
export async function hash(v){const b=await crypto.subtle.digest("SHA-256",enc.encode(v));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
export async function passwordHash(password,salt){const key=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);const b=await crypto.subtle.deriveBits({name:"PBKDF2",salt:Uint8Array.from(salt.match(/../g).map(x=>parseInt(x,16))),iterations:210000,hash:"SHA-256"},key,256);return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
export function sessionCookie(token,maxAge=43200){return `farhan_v2_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`}
export function readCookie(req){const s=req.headers.get("Cookie")||"";const p=s.split(";").map(x=>x.trim()).find(x=>x.startsWith("farhan_v2_session="));return p?decodeURIComponent(p.slice(18)):""}
export async function requireUser(req,env){if(!env.DB)return {response:fail("D1 binding DB is missing",503)};const token=readCookie(req);if(!token)return {response:fail("Sign in required",401)};const th=await hash(token);const u=await env.DB.prepare("SELECT u.id,u.email,u.display_name,u.role FROM v2_sessions s JOIN v2_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.status='active'").bind(th,new Date().toISOString()).first();return u?{user:u}:{response:fail("Session expired; sign in again",401)}}
export async function requireWorkspace(req,env,user){
 const requested=text(req.headers.get("X-Workspace-Id")||new URL(req.url).searchParams.get("workspace_id"),80);
 const sql="SELECT w.id,w.name,w.slug,m.role FROM v2_workspace_members m JOIN v2_workspaces w ON w.id=m.workspace_id WHERE m.user_id=? AND m.status='active' AND w.status='active'"+(requested?" AND w.id=?":"")+" ORDER BY w.created_at LIMIT 1";
 const q=env.DB.prepare(sql);const membership=requested?await q.bind(user.id,requested).first():await q.bind(user.id).first();
 if(!membership)return {response:fail(requested?"Workspace access denied":"No active workspace; create a workspace first",403)};
 // Pause workspace mutations during emergency stop; preserve reads and control-plane access.
 const isMutation=!["GET","HEAD","OPTIONS"].includes(req.method.toUpperCase());
 const isControlPlane=new URL(req.url).pathname==="/api/v2/control-plane";
 if(isMutation&&!isControlPlane){
  try{
   const stop=await env.DB.prepare("SELECT enabled,reason FROM v2_workspace_emergency_stops WHERE workspace_id=?").bind(membership.id).first();
   if(Number(stop?.enabled)===1)return {response:fail("Workspace emergency stop is enabled. Mutating operations are paused.",423)};
  }catch(error){
   // Older databases may not have migration 0200 yet; retain compatibility until applied.
   if(!String(error?.message||error).toLowerCase().includes("no such table"))throw error;
  }
 }
 return {workspace:membership,workspaceId:membership.id,workspaceRole:membership.role};
}
export function requireWorkspaceWrite(membership){return ["owner","admin","manager","editor"].includes(membership.workspaceRole)?null:fail("Workspace editor permission required",403)}
export async function audit(env,userId,action,type="",entityId=""){try{await env.DB.prepare("INSERT INTO v2_audit_log(id,user_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)").bind(id(),userId,action,type,entityId).run()}catch{}}

export async function requireFeature(env,workspaceId,featureKey){
 try{
  const flag=await env.DB.prepare("SELECT enabled FROM v2_workspace_feature_flags WHERE workspace_id=? AND feature_key=?").bind(workspaceId,featureKey).first();
  if(flag&&Number(flag.enabled)===0)return fail("This workspace feature is disabled: "+featureKey,403);
  return null;
 }catch(error){
  // Existing deployments remain compatible until additive migration 0200 is applied.
  if(String(error?.message||error).toLowerCase().includes("no such table"))return null;
  throw error;
 }
}


const DEFAULT_ROLE_PERMISSIONS={
 owner:["*"],
 admin:["*"],
 manager:["products.read","products.write","customers.read","customers.write","orders.read","orders.write","ledger.read","ledger.write"],
 editor:["products.read","products.write","customers.read","customers.write","orders.read","orders.write","ledger.read"],
 viewer:["products.read","customers.read","orders.read","ledger.read"]
};
export async function requireWorkspacePermission(env,workspaceId,role,permissionKey){
 if(role==="owner")return null;
 try{
  const override=await env.DB.prepare("SELECT allowed FROM v2_workspace_role_permissions WHERE workspace_id=? AND role=? AND permission_key=?").bind(workspaceId,role,permissionKey).first();
  if(override)return Number(override.allowed)===1?null:fail("Permission denied: "+permissionKey,403);
 }catch(error){
  if(!String(error?.message||error).toLowerCase().includes("no such table"))throw error;
 }
 const defaults=DEFAULT_ROLE_PERMISSIONS[role]||[];
 return defaults.includes("*")||defaults.includes(permissionKey)?null:fail("Permission denied: "+permissionKey,403);
}


// Workspace-scoped audit stream; never expose the legacy global audit table to a workspace.
export async function workspaceAudit(env,workspaceId,userId,action,entityType="",entityId=""){
 try{await env.DB.prepare("INSERT INTO v2_workspace_audit_log(id,workspace_id,user_id,action,entity_type,entity_id) VALUES(?,?,?,?,?,?)").bind(id(),workspaceId,userId,action,entityType,entityId).run()}catch{}
}
