import {json,fail,body,id,text,requireUser,requireWorkspace,requireWorkspaceWrite,audit} from "../../_v2/shared.js";
const statuses=new Set(["open","locked","archived"]);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const categoryId=text(new URL(request.url).searchParams.get("category_id"),64);
 let sql="SELECT t.id,t.category_id,c.name category_name,t.title,t.body_text,t.status,t.created_by,t.created_at,t.updated_at,COUNT(p.id) reply_count FROM v2_forum_topics t JOIN v2_forum_categories c ON c.id=t.category_id AND c.workspace_id=t.workspace_id LEFT JOIN v2_forum_posts p ON p.topic_id=t.id AND p.workspace_id=t.workspace_id AND p.status='visible' WHERE t.workspace_id=?";
 const args=[w.workspaceId];if(categoryId){sql+=" AND t.category_id=?";args.push(categoryId)}sql+=" GROUP BY t.id ORDER BY t.created_at DESC LIMIT 1000";
 const r=await env.DB.prepare(sql).bind(...args).all();return json({ok:true,items:r.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),categoryId=text(b?.categoryId,64),title=text(b?.title,180),bodyText=text(b?.bodyText,10000);
 if(!categoryId||!title||!bodyText)return fail("Category, topic title and body are required");
 const c=await env.DB.prepare("SELECT id FROM v2_forum_categories WHERE id=? AND workspace_id=? AND status='active'").bind(categoryId,w.workspaceId).first();if(!c)return fail("Active forum category not found",404);
 const tid=id();
 await env.DB.prepare("INSERT INTO v2_forum_topics(id,workspace_id,category_id,title,body_text,created_by) VALUES(?,?,?,?,?,?)").bind(tid,w.workspaceId,categoryId,title,bodyText,a.user.id).run();
 await audit(env,a.user.id,"forum.topic_create","forum_topic",tid);
 return json({ok:true,id:tid,status:"open"},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const denied=requireWorkspaceWrite(w);if(denied)return denied;
 const b=await body(request),tid=text(b?.id,64),status=text(b?.status,20);
 if(!tid||!statuses.has(status))return fail("Topic id and valid status are required");
 const r=await env.DB.prepare("UPDATE v2_forum_topics SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND workspace_id=?").bind(status,tid,w.workspaceId).run();
 if(!(r.meta?.changes>0))return fail("Forum topic not found",404);
 await audit(env,a.user.id,"forum.topic_update","forum_topic",tid);
 return json({ok:true,id:tid,status});
}
