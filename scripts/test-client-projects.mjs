import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {hash} from "../functions/_v2/shared.js";
import {onRequestGet as getProjects,onRequestPost as createProject,onRequestPatch as updateProject} from "../functions/api/v2/projects.js";
import {onRequestGet as getTasks,onRequestPost as createTask,onRequestPatch as updateTask} from "../functions/api/v2/project-tasks.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
async function invoke(handler,{method="POST",role="manager",workspace=true,client=true,project=true,task=true,member=true,body={},url="https://platform.example/api/v2/projects"}={}){
 const token="project-tests-session",tokenHash=await hash(token),writes=[],reads=[];
 const env={DB:{prepare(sql){return{bind(...args){return{
  async first(){
   if(sql.includes("FROM v2_sessions s JOIN v2_users u"))return args[0]===tokenHash?{id:"user-1",email:"owner@example.test",display_name:"Owner",role:"owner"}:null;
   if(sql.includes("FROM v2_workspace_members m JOIN v2_workspaces w"))return workspace?{id:"workspace-1",name:"Workspace",slug:"workspace",role}:null;
   if(sql.startsWith("SELECT id FROM v2_clients WHERE id=? AND workspace_id=?"))return client?{id:args[0],workspace_id:args[1]}:null;
   if(sql.startsWith("SELECT id FROM v2_client_projects WHERE id=? AND workspace_id=?"))return project?{id:args[0],workspace_id:args[1]}:null;
   if(sql.startsWith("SELECT id FROM v2_client_project_tasks WHERE id=? AND workspace_id=?"))return task?{id:args[0],workspace_id:args[1]}:null;
   if(sql.startsWith("SELECT user_id FROM v2_workspace_members WHERE user_id=?"))return member?{user_id:args[0]}:null;
   throw Error("Unexpected first query: "+sql);
  },
  async all(){reads.push({sql,args});return{results:[]}},
  async run(){writes.push({sql,args});return{meta:{changes:1}}}
 }}}}}};
 const request=new Request(url,{method,headers:{"content-type":"application/json",cookie:"farhan_v2_session="+token},...(method!=="GET"?{body:JSON.stringify(body)}:{})});
 const response=await handler({request,env});return{response,writes,reads};
}
test("project list is workspace scoped",async()=>{const{response,reads}=await invoke(getProjects,{method:"GET"});assert.equal(response.status,200);assert.match(reads[0].sql,/p.workspace_id=\?/);});
test("non-member cannot read projects",async()=>{const{response,reads}=await invoke(getProjects,{method:"GET",workspace:false});assert.equal(response.status,403);assert.equal(reads.length,0);});
test("manager can create a project for workspace client",async()=>{const{response,writes}=await invoke(createProject,{body:{client_id:"client-1",title:"Website launch",budget_amount:50000,currency:"PKR"}});assert.equal(response.status,201);assert.ok(writes.some(x=>x.sql.startsWith("INSERT INTO v2_client_projects")));});
test("viewer cannot create project",async()=>{const{response,writes}=await invoke(createProject,{role:"viewer",body:{client_id:"client-1",title:"No"}});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("project creation rejects client outside workspace",async()=>{const{response,writes}=await invoke(createProject,{client:false,body:{client_id:"foreign-client",title:"No"}});assert.equal(response.status,404);assert.equal(writes.length,0);});
test("project creation rejects invalid budget and currency",async()=>{for(const body of [{client_id:"client-1",title:"Bad",budget_amount:-1},{client_id:"client-1",title:"Bad",currency:"USDD"}]){const{response,writes}=await invoke(createProject,{body});assert.equal(response.status,400);assert.equal(writes.length,0)}});
test("project status update is workspace scoped",async()=>{const{response,writes}=await invoke(updateProject,{method:"PATCH",body:{id:"project-1",status:"active"}});assert.equal(response.status,200);assert.match(writes[0].sql,/WHERE id=\? AND workspace_id=\?/);});
test("invalid project status rejected",async()=>{const{response,writes}=await invoke(updateProject,{method:"PATCH",body:{id:"project-1",status:"admin"}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("task list requires project in workspace",async()=>{const{response,reads}=await invoke(getTasks,{method:"GET",url:"https://platform.example/api/v2/project-tasks?project_id=project-1"});assert.equal(response.status,200);assert.match(reads[0].sql,/t.workspace_id=\?/);});
test("task cannot be created for foreign project",async()=>{const{response,writes}=await invoke(createTask,{project:false,body:{project_id:"foreign",title:"Task"}});assert.equal(response.status,404);assert.equal(writes.length,0);});
test("manager can create task",async()=>{const{response,writes}=await invoke(createTask,{body:{project_id:"project-1",title:"Prepare assets",priority:"high"}});assert.equal(response.status,201);assert.ok(writes.some(x=>x.sql.startsWith("INSERT INTO v2_client_project_tasks")));});
test("task assignee must be an active workspace member",async()=>{const{response,writes}=await invoke(createTask,{member:false,body:{project_id:"project-1",title:"Assigned task",assigned_to:"foreign-user"}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("viewer cannot update task",async()=>{const{response,writes}=await invoke(updateTask,{method:"PATCH",role:"viewer",body:{id:"task-1",status:"done"}});assert.equal(response.status,403);assert.equal(writes.length,0);});
test("task update validates status",async()=>{const{response,writes}=await invoke(updateTask,{method:"PATCH",body:{id:"task-1",status:"invalid"}});assert.equal(response.status,400);assert.equal(writes.length,0);});
test("task update only affects active workspace",async()=>{const{response,writes}=await invoke(updateTask,{method:"PATCH",body:{id:"task-1",status:"done"}});assert.equal(response.status,200);assert.match(writes[0].sql,/WHERE id=\? AND workspace_id=\?/);});
