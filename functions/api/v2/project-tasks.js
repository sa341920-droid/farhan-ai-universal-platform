import {json,fail,body,id,text,requireUser,requireWorkspace,audit} from "../../_v2/shared.js";
const managers=new Set(["owner","admin","manager"]);
const states=new Set(["todo","in_progress","review","done","blocked","cancelled"]);
const priorities=new Set(["low","normal","high","urgent"]);
const clean=(v,n)=>text(v,n),dateOk=v=>!v||/^\\d{4}-\\d{2}-\\d{2}$/.test(v);
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const url=new URL(request.url),projectId=clean(url.searchParams.get("project_id"),64),status=url.searchParams.get("status");
 if(!projectId)return fail("Project id required");
 if(status&&!states.has(status))return fail("Invalid task status");
 const project=await env.DB.prepare("SELECT id FROM v2_client_projects WHERE id=? AND workspace_id=?").bind(projectId,w.workspaceId).first();if(!project)return fail("Project not found",404);
 let sql="SELECT t.id,t.project_id,t.title,t.description,t.status,t.priority,t.assigned_to,u.display_name AS assignee_name,t.due_date,t.created_at,t.updated_at FROM v2_client_project_tasks t LEFT JOIN v2_users u ON u.id=t.assigned_to WHERE t.workspace_id=? AND t.project_id=?";
 const args=[w.workspaceId,projectId];if(status){sql+=" AND t.status=?";args.push(status)}sql+=" ORDER BY CASE t.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END,t.due_date LIMIT 500";
 const result=await env.DB.prepare(sql).bind(...args).all();return json({ok:true,items:result.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.workspaceRole))return fail("Workspace manager permission required",403);
 const b=await body(request),projectId=clean(b?.project_id,64),title=clean(b?.title,180),status=clean(b?.status||"todo",20),priority=clean(b?.priority||"normal",20),due=clean(b?.due_date,10),assignee=clean(b?.assigned_to,64)||null;
 if(!projectId||!title)return fail("Project and task title are required");
 if(!states.has(status)||!priorities.has(priority)||!dateOk(due))return fail("Invalid task status, priority or due date");
 const project=await env.DB.prepare("SELECT id FROM v2_client_projects WHERE id=? AND workspace_id=?").bind(projectId,w.workspaceId).first();if(!project)return fail("Project not found",404);
 if(assignee){const member=await env.DB.prepare("SELECT user_id FROM v2_workspace_members WHERE user_id=? AND workspace_id=? AND status='active'").bind(assignee,w.workspaceId).first();if(!member)return fail("Assignee must be an active member of this workspace",400)}
 const taskId=id();try{await env.DB.prepare("INSERT INTO v2_client_project_tasks(id,workspace_id,project_id,title,description,status,priority,assigned_to,due_date,created_by) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(taskId,w.workspaceId,projectId,title,clean(b?.description,3000)||null,status,priority,assignee,due||null,a.user.id).run()}catch{return fail("Task could not be saved",409)}
 await audit(env,a.user.id,"client_project_task.create","client_project_task",taskId);return json({ok:true,id:taskId,status},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.workspaceRole))return fail("Workspace manager permission required",403);
 const b=await body(request),taskId=clean(b?.id,64);if(!taskId)return fail("Task id required");
 const current=await env.DB.prepare("SELECT id FROM v2_client_project_tasks WHERE id=? AND workspace_id=?").bind(taskId,w.workspaceId).first();if(!current)return fail("Task not found",404);
 const fields={title:180,description:3000,status:20,priority:20,due_date:10,assigned_to:64},sets=[],values=[];
 for(const [key,max] of Object.entries(fields)){if(!Object.hasOwn(b,key))continue;let value=clean(b[key],max);
  if(key==="status"&&!states.has(value))return fail("Invalid task status");if(key==="priority"&&!priorities.has(value))return fail("Invalid task priority");if(key==="due_date"&&!dateOk(value))return fail("Due date must use YYYY-MM-DD");if(key==="title"&&!value)return fail("Task title cannot be empty");if(["description","due_date","assigned_to"].includes(key))value=value||null;
  if(key==="assigned_to"&&value){const member=await env.DB.prepare("SELECT user_id FROM v2_workspace_members WHERE user_id=? AND workspace_id=? AND status='active'").bind(value,w.workspaceId).first();if(!member)return fail("Assignee must be an active member of this workspace",400)}
  sets.push(key+"=?");values.push(value)
 }
 if(!sets.length)return fail("No editable task fields supplied");sets.push("updated_at=CURRENT_TIMESTAMP");values.push(taskId,w.workspaceId);
 try{await env.DB.prepare("UPDATE v2_client_project_tasks SET "+sets.join(",")+" WHERE id=? AND workspace_id=?").bind(...values).run()}catch{return fail("Task update failed",409)}
 await audit(env,a.user.id,"client_project_task.update","client_project_task",taskId);return json({ok:true,id:taskId});
}
