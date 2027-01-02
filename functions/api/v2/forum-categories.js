import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const r=await env.DB.prepare("SELECT c.id,c.name,c.description,c.sort_order,c.status,c.created_at,COUNT(t.id) topic_count FROM v2_forum_categories c LEFT JOIN v2_forum_topics t ON t.category_id=c.id AND t.workspace_id=c.workspace_id WHERE c.workspace_id=? GROUP BY c.id ORDER BY c.sort_order,c.name").bind(w.workspaceId).all();
 return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),name=text(b?.name,120),description=text(b?.description,1000),sort=Number(b?.sortOrder??0);
 if(!name||!Number.isInteger(sort))return fail("Category name and integer sort order are required");
 const cid=id();
 try{await env.DB.prepare("INSERT INTO v2_forum_categories(id,workspace_id,name,description,sort_order,created_by) VALUES(?,?,?,?,?,?)").bind(cid,w.workspaceId,name,description,sort,a.user.id).run()}
 catch{return fail("Forum category already exists",409)}
 await audit(env,a.user.id,"forum.category_create","forum_category",cid);
 return json({ok:true,id:cid,status:"active"},201);
}
