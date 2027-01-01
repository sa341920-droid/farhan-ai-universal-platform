import {json,fail,body,id,text,requireUser,audit} from "../../_v2/shared.js";
async function member(env,wid,uid){return env.DB.prepare("SELECT m.role,w.status FROM v2_workspace_members m JOIN v2_workspaces w ON w.id=m.workspace_id WHERE m.workspace_id=? AND m.user_id=? AND m.status='active'").bind(wid,uid).first()}
export async function onRequestGet({request,env}){const a=await requireUser(request,env);if(a.response)return a.response;const r=await env.DB.prepare("SELECT n.id,n.name,n.category_group,n.is_system,n.workspace_id FROM v2_niches n WHERE n.is_system=1 OR n.workspace_id IN (SELECT workspace_id FROM v2_workspace_members WHERE user_id=? AND status='active') ORDER BY n.category_group,n.name").bind(a.user.id).all();return json({ok:true,items:r.results})}
export async function onRequestPost({request,env}){const a=await requireUser(request,env);if(a.response)return a.response;const b=await body(request),name=text(b?.name,120),group=text(b?.category_group||"general",60),wid=text(b?.workspaceId,64);if(!name||!wid)return fail("Niche name and workspaceId required");const m=await member(env,wid,a.user.id);if(!m||m.status!=="active"||!["owner","admin","manager"].includes(m.role))return fail("Workspace manager permission required",403);const nid=id();try{await env.DB.prepare("INSERT INTO v2_niches(id,name,category_group,is_system,workspace_id,created_by) VALUES(?,?,?,0,?,?)").bind(nid,name,group,wid,a.user.id).run();await audit(env,a.user.id,"niche.create","niche",nid);return json({ok:true,id:nid,name},201)}catch{return fail("Niche already exists in this workspace or could not be created",409)}}

export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const b=await body(request),nid=text(b?.id,64);if(!nid)return fail("Niche id required");
 const current=await env.DB.prepare("SELECT id,name,is_system,workspace_id FROM v2_niches WHERE id=?").bind(nid).first();
 if(!current)return fail("Niche not found",404);if(current.is_system||!current.workspace_id)return fail("System niches cannot be edited",403);
 const m=await member(env,current.workspace_id,a.user.id);if(!m||m.status!=="active"||!["owner","admin","manager"].includes(m.role))return fail("Workspace manager permission required",403);
 const sets=[],values=[];if(Object.hasOwn(b,"name")){const name=text(b.name,120);if(!name)return fail("Niche name cannot be empty");sets.push("name=?");values.push(name)}if(Object.hasOwn(b,"category_group")){const group=text(b.category_group,60);if(!group)return fail("Category group cannot be empty");sets.push("category_group=?");values.push(group)}
 if(!sets.length)return fail("No editable niche fields supplied");values.push(nid,current.workspace_id);
 try{await env.DB.prepare("UPDATE v2_niches SET "+sets.join(",")+" WHERE id=? AND workspace_id=? AND is_system=0").bind(...values).run()}catch{return fail("Niche name already exists in this workspace",409)}
 await audit(env,a.user.id,"niche.update","niche",nid);return json({ok:true,id:nid});
}
export async function onRequestDelete({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const b=await body(request),nid=text(b?.id,64);if(!nid)return fail("Niche id required");
 const current=await env.DB.prepare("SELECT id,is_system,workspace_id FROM v2_niches WHERE id=?").bind(nid).first();
 if(!current)return fail("Niche not found",404);if(current.is_system||!current.workspace_id)return fail("System niches cannot be deleted",403);
 const m=await member(env,current.workspace_id,a.user.id);if(!m||m.status!=="active"||!["owner","admin","manager"].includes(m.role))return fail("Workspace manager permission required",403);
 try{await env.DB.prepare("DELETE FROM v2_niches WHERE id=? AND workspace_id=? AND is_system=0").bind(nid,current.workspace_id).run()}catch{return fail("Niche is in use by one or more channels; reassign those channels before deleting",409)}
 await audit(env,a.user.id,"niche.delete","niche",nid);return json({ok:true,id:nid});
}
