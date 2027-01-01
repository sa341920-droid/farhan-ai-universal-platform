import {json,fail,body,id,text,requireUser,requireWorkspace,audit} from "../../_v2/shared.js";
const managers=new Set(["owner","admin","manager"]);
const projectStates=new Set(["planned","active","on_hold","completed","cancelled"]);
const taskStates=new Set(["todo","in_progress","review","done","blocked","cancelled"]);
const priorities=new Set(["low","normal","high","urgent"]);
const clean=(v,n)=>text(v,n);
const dateOk=v=>!v||/^\\d{4}-\\d{2}-\\d{2}$/.test(v);
const amountOk=v=>Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1000000000000;
export async function onRequestGet({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 const url=new URL(request.url),status=url.searchParams.get("status"),clientId=clean(url.searchParams.get("client_id"),64);
 if(status&&!projectStates.has(status))return fail("Invalid project status");
 let sql="SELECT p.id,p.client_id,c.name AS client_name,p.project_code,p.title,p.description,p.status,p.budget_amount,p.currency,p.start_date,p.due_date,p.created_at,p.updated_at,(SELECT COUNT(*) FROM v2_client_project_tasks t WHERE t.project_id=p.id AND t.workspace_id=p.workspace_id) AS task_count,(SELECT COUNT(*) FROM v2_client_project_tasks t WHERE t.project_id=p.id AND t.workspace_id=p.workspace_id AND t.status='done') AS completed_tasks FROM v2_client_projects p JOIN v2_clients c ON c.id=p.client_id AND c.workspace_id=p.workspace_id WHERE p.workspace_id=?";
 const args=[w.workspaceId];if(status){sql+=" AND p.status=?";args.push(status)}if(clientId){sql+=" AND p.client_id=?";args.push(clientId)}sql+=" ORDER BY p.created_at DESC LIMIT 500";
 const result=await env.DB.prepare(sql).bind(...args).all();return json({ok:true,items:result.results||[]});
}
export async function onRequestPost({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.workspaceRole))return fail("Workspace manager permission required",403);
 const b=await body(request),clientId=clean(b?.client_id,64),title=clean(b?.title,180),status=clean(b?.status||"planned",20),budget=Number(b?.budget_amount??0),currency=clean(b?.currency||"PKR",3).toUpperCase(),start=clean(b?.start_date,10),due=clean(b?.due_date,10);
 if(!clientId||!title)return fail("Client and project title are required");
 if(!projectStates.has(status)||!amountOk(budget)||!/^[A-Z]{3}$/.test(currency)||!dateOk(start)||!dateOk(due))return fail("Invalid project status, budget, currency or date");
 const projectId=id(),code=clean(b?.project_code,64)||null;
 const client=await env.DB.prepare("SELECT id FROM v2_clients WHERE id=? AND workspace_id=?").bind(clientId,w.workspaceId).first();
 if(!client)return fail("Client not found in active workspace",404);
 try{await env.DB.prepare("INSERT INTO v2_client_projects(id,workspace_id,client_id,project_code,title,description,status,budget_amount,currency,start_date,due_date,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").bind(projectId,w.workspaceId,clientId,code,title,clean(b?.description,4000)||null,status,budget,currency,start||null,due||null,a.user.id).run()}
 catch{return fail("Project could not be saved; project code may already exist or data is invalid",409)}
 await audit(env,a.user.id,"client_project.create","client_project",projectId);return json({ok:true,id:projectId,status},201);
}
export async function onRequestPatch({request,env}){
 const a=await requireUser(request,env);if(a.response)return a.response;
 const w=await requireWorkspace(request,env,a.user);if(w.response)return w.response;
 if(!managers.has(w.workspaceRole))return fail("Workspace manager permission required",403);
 const b=await body(request),projectId=clean(b?.id,64);if(!projectId)return fail("Project id required");
 const current=await env.DB.prepare("SELECT id FROM v2_client_projects WHERE id=? AND workspace_id=?").bind(projectId,w.workspaceId).first();if(!current)return fail("Project not found",404);
 const fields={title:180,description:4000,status:20,budget_amount:30,currency:3,start_date:10,due_date:10,project_code:64};
 const sets=[],values=[];
 for(const [key,max] of Object.entries(fields)){if(!Object.hasOwn(b,key))continue;let value=b[key];
  if(key==="budget_amount"){if(!amountOk(value))return fail("Budget must be a non-negative amount");value=Number(value)}
  else {value=clean(value,max);if(key==="status"&&!projectStates.has(value))return fail("Invalid project status");if(key==="currency"){value=value.toUpperCase();if(!/^[A-Z]{3}$/.test(value))return fail("Currency must be a 3-letter code")}if(["start_date","due_date"].includes(key)&&!dateOk(value))return fail("Dates must use YYYY-MM-DD");if(key==="title"&&!value)return fail("Project title cannot be empty");if(["description","project_code","start_date","due_date"].includes(key))value=value||null}
  sets.push(key+"=?");values.push(value)
 }
 if(!sets.length)return fail("No editable project fields supplied");sets.push("updated_at=CURRENT_TIMESTAMP");values.push(projectId,w.workspaceId);
 try{await env.DB.prepare("UPDATE v2_client_projects SET "+sets.join(",")+" WHERE id=? AND workspace_id=?").bind(...values).run()}catch{return fail("Project update conflicts with existing data",409)}
 await audit(env,a.user.id,"client_project.update","client_project",projectId);return json({ok:true,id:projectId});
}
